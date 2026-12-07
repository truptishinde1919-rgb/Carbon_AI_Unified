from __future__ import annotations

import re
from typing import Literal, Optional, Union
from pydantic import BaseModel, Field, field_validator, model_validator

PARAMETER_CATEGORIES = (
    "Raw biomass characterization",
    "Drying",
    "Pyrolysis/carbonization",
    "Chemical activation",
    "Physical activation",
    "Ball milling",
    "Activated carbon characterization",
    "Electrode fabrication",
    "Electrochemical testing",
)

ParameterCategory = Literal[
    "Raw biomass characterization",
    "Drying",
    "Pyrolysis/carbonization",
    "Chemical activation",
    "Physical activation",
    "Ball milling",
    "Activated carbon characterization",
    "Electrode fabrication",
    "Electrochemical testing",
]

ApplicationScope = Literal[
    "supercapacitor",
    "water_treatment_adsorption",
    "general_characterization",
]

TestingConfig = Literal[
    "two_electrode",
    "three_electrode",
    "adsorption_batch",
    "characterization_only",
    "not_applicable",
]

DOI_REGEX = re.compile(r"^10\.\d{4,9}/\S+$")


class ResearchPaper(BaseModel):
    paper_id: str = Field(min_length=1)
    short_label: str = Field(min_length=1)
    title: str = Field(min_length=1)
    authors: list[str] = Field(default_factory=list)
    year: int = Field(ge=1900, le=2100)
    journal: str = Field(min_length=1)
    volume_issue: Optional[str] = None
    page_span: Optional[str] = None
    doi: str
    source_url: str
    application_scope: ApplicationScope
    biomasses: list[str] = Field(default_factory=list)
    pdf_verified: bool = False
    pdf_filename: Optional[str] = None
    pdf_pages_available: Optional[int] = None
    pdf_pages_total: Optional[int] = None
    scope_note: Optional[str] = None

    @field_validator("doi")
    @classmethod
    def validate_doi(cls, v: str) -> str:
        v = v.strip()
        if not DOI_REGEX.match(v):
            raise ValueError(f"Invalid DOI format: '{v}'")
        return v


class ResearchRecord(BaseModel):
    record_id: str = Field(min_length=1)
    paper_id: str = Field(min_length=1)
    doi: str
    source_url: str
    biomass: str = Field(min_length=1)
    sample_label: Optional[str] = None
    category: ParameterCategory
    parameter_key: str = Field(min_length=1)
    parameter_label: str = Field(min_length=1)
    value: Optional[Union[float, int, str]] = None
    range_min: Optional[float] = None
    range_max: Optional[float] = None
    unit: str = Field(min_length=1)
    conditions: Optional[str] = None
    testing_config: TestingConfig = "not_applicable"
    application_scope: ApplicationScope
    page_ref: Optional[str] = None
    value_kind: Literal["reported", "not_reported"] = "reported"
    verification_status: Literal["verified", "pending_verification", "not_reported"] = "verified"
    data_class: Literal["Research"] = "Research"
    notes: Optional[str] = None

    @field_validator("doi")
    @classmethod
    def validate_doi(cls, v: str) -> str:
        v = v.strip()
        if not DOI_REGEX.match(v):
            raise ValueError(f"Invalid DOI format: '{v}'")
        return v

    @model_validator(mode="after")
    def validate_scientific_integrity(self) -> "ResearchRecord":
        if self.range_min is not None and self.range_max is not None and self.range_min > self.range_max:
            raise ValueError(f"Record '{self.record_id}': range_min ({self.range_min}) > range_max ({self.range_max})")

        has_value = self.value is not None or self.range_min is not None or self.range_max is not None
        if not has_value and self.value_kind != "not_reported":
            raise ValueError(f"Record '{self.record_id}' has null value so value_kind must be 'not_reported'")
        if has_value and self.value_kind == "not_reported":
            raise ValueError(f"Record '{self.record_id}' has a value so value_kind cannot be 'not_reported'")

        if self.value_kind == "not_reported" and self.verification_status != "not_reported":
            raise ValueError(f"Record '{self.record_id}' is not_reported so verification_status must be 'not_reported'")
        if self.verification_status == "verified" and not self.page_ref:
            raise ValueError(f"Record '{self.record_id}' is marked verified without a page_ref")

        # Specific capacitance in F/g is strictly an electrochemical testing outcome, never Chemical activation.
        is_capacitance = (
            self.parameter_key == "specific_capacitance"
            or self.unit.strip().lower() == "f/g"
        )
        if is_capacitance and self.category != "Electrochemical testing":
            raise ValueError(
                f"Record '{self.record_id}': specific capacitance ({self.unit}) must be categorized under "
                f"'Electrochemical testing', not '{self.category}'."
            )

        # Water-treatment adsorption results must not be tagged as supercapacitor electrode testing.
        if self.application_scope == "water_treatment_adsorption" and self.testing_config in (
            "two_electrode",
            "three_electrode",
        ):
            raise ValueError(
                f"Record '{self.record_id}': water-treatment adsorption study cannot use testing_config '{self.testing_config}'."
            )

        return self


class ResearchDatabaseFile(BaseModel):
    schema_version: str = "1.0.0"
    data_class: Literal["Research"] = "Research"
    papers: list[ResearchPaper]
    records: list[ResearchRecord]


class ResearchCompareReq(BaseModel):
    biomasses: list[str] = Field(default_factory=list)
    paper_ids: list[str] = Field(default_factory=list)
    categories: list[ParameterCategory] = Field(default_factory=list)
    include_unreported: bool = True
