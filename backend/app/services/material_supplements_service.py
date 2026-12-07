"""Loader for the four normalized biomass research-paper CSV supplements."""
from __future__ import annotations

import csv
import hashlib
import re
from functools import lru_cache
from pathlib import Path
from typing import Any


BASE = Path(__file__).resolve().parents[2]
DATA_DIR = BASE / "data" / "research" / "material_supplements"

MATERIAL_ALIASES = {
    "coconut husk": "Coconut Husk",
    "coconut shell": "Coconut Shell",
    "rice husk": "Rice Husk",
    "sugarcane bagasse": "Sugarcane Bagasse",
}
PAPER_DOIS = {
    "paper_2_supplement": "10.1016/j.matpr.2022.05.413",
    "paper_3_supplement": "10.1016/j.jaap.2008.04.007",
    "paper_4_supplement": "10.1016/j.biortech.2008.01.041",
}
EXPECTED_CSV_FILENAMES = {
    f"{material.replace(' ', '_')}{suffix}.csv"
    for material in MATERIAL_ALIASES.values()
    for suffix in ("", "_Paper2_Supplement", "_Paper3_Supplement", "_Paper4_Supplement")
}

NUMERIC_UNITS = {
    "%",
    "wt%",
    "mm",
    "g/cm3",
    "g",
    "°c",
    "min",
    "°c/min",
    "m2/g",
    "cm3/g",
    "nm",
    "mg/g",
    "f/g",
    "days",
    "cm3/min",
    "h",
    "µm",
}


class MaterialSupplementDataError(RuntimeError):
    """Raised when the research supplement files cannot be loaded safely."""


def _clean(value: Any) -> str:
    return str(value).strip() if value is not None else ""


def _normalize_material(value: str) -> str:
    key = re.sub(r"[\s_-]+", " ", value.strip().lower())
    return MATERIAL_ALIASES.get(key, value.strip())


def _is_not_studied_scope(parameter: str, value: str) -> bool:
    parameter_key = re.sub(r"[^a-z]+", " ", parameter.lower()).strip()
    value_key = value.strip().lower()
    return parameter_key in ("material studied", "material inclusion") and (
        value_key in ("no", "not studied", "not included", "not applicable")
        or value_key.startswith(("not among", "not studied", "not included"))
    )


def _is_numeric_unit(unit: str) -> bool:
    normalized = unit.strip().lower().replace("²", "2").replace("³", "3").replace(" ", "")
    normalized = normalized.replace("Â", "")
    return normalized in NUMERIC_UNITS


def _paper_id(filename: str) -> str:
    if "Paper2" in filename:
        return "paper_2_supplement"
    if "Paper3" in filename:
        return "paper_3_supplement"
    if "Paper4" in filename:
        return "paper_4_supplement"
    return "paper_1"


def _category(category: str, parameter: str) -> str:
    c = category.strip().lower()
    p = parameter.strip().lower()

    if p in ("material inclusion", "material studied", "raw material", "suitability for activated-carbon production"):
        return "Applicability / Study Scope"
    if c == "proximate analysis" or p in ("fixed carbon", "volatile matter") or "volatile matter" in p:
        return "Proximate Analysis"
    if c in ("composition", "lignocellulosic composition"):
        return "Biomass Composition"
    if c == "physical properties":
        return "Physical Properties"
    if c == "preparation" or any(term in p for term in ("drying", "sun-drying", "feed moisture", "raw material preparation", "particle size prepared", "initial biomass mass", "washing")):
        return "Preparation Parameters"
    if c == "pyrolysis" or any(term in p for term in ("carbonization temperature", "heating rate", "nitrogen flow", "carbonization atmosphere", "inert gas / atmosphere", "pyrolysis/carbonization", "residence time", "retention time")):
        return "Pyrolysis / Carbonization"
    if c == "activation" or any(term in p for term in ("activation", "activating agent", "impregnation ratio")):
        return "Activation Parameters"
    if "specific capacitance" in p or c == "electrochemical testing":
        return "Supercapacitor Performance"
    if c == "performance":
        return "Carbon Material Properties"
    if c in ("material properties", "outcome") or any(term in p for term in (
        "bet surface", "pore", "mesopore", "yield", "adsorption", "iodine number",
        "ft-ir", "ftir", "sem", "tga", "xrd", "ph",
    )):
        return "Carbon Material Properties"
    return "Applicability / Study Scope"


def _doi(value: str) -> str:
    value = value.strip()
    if not value or value.lower().startswith("not provided") or value.lower().startswith("doi not"):
        return ""
    if "doi.org/" in value.lower():
        value = value[value.lower().find("doi.org/") + 8 :]
    return value


def _evidence_status(value: str, sample: str, conditions: str, notes: str, parameter: str) -> str:
    value_text = value.strip().lower()
    text = " ".join((sample, conditions, notes)).lower()
    parameter_text = parameter.strip().lower()
    if not value_text or value_text.startswith("not reported"):
        return "Not Reported"
    if any(term in text for term in ("not equivalent to untreated", "not equivalent to raw")) or any(term in text for term in ("fly ash", "bottom ash")):
        return "Requires Verification"
    if any(term in parameter_text for term in ("material inclusion", "material studied")) and any(
        term in " ".join((value_text, text)) for term in ("not studied", "not among", "not included", "commercial comparison", "commercial comparator")
    ):
        return "Not Applicable"
    if "not applicable" in value_text or "not applicable" in text:
        return "Not Applicable"
    if any(x in text for x in ("study-wide", "general process", "general range", "study background", "not a material-specific")):
        return "Study-wide Condition"
    if "requires verification" in text or "doi not provided" in text or "doi not included" in text:
        return "Requires Verification"
    return "Material-specific Result"


def _source_columns(row: dict[str, str]) -> dict[str, str]:
    keys = {k.lower().strip().replace(" ", "_"): v for k, v in row.items() if k is not None}
    return keys


def _validate_headers(path: Path, fieldnames: list[str] | None) -> None:
    columns = {
        name.lower().strip().replace(" ", "_")
        for name in (fieldnames or [])
        if name
    }
    missing = sorted({"material", "parameter", "reported_value"} - columns)
    if not fieldnames or missing:
        detail = ", ".join(missing) if missing else "header row"
        raise MaterialSupplementDataError(
            f"Invalid research CSV headers in '{path}'; missing required columns: {detail}."
        )


@lru_cache(maxsize=1)
def load_supplements() -> dict[str, Any]:
    records: list[dict[str, Any]] = []
    if not DATA_DIR.is_dir():
        raise MaterialSupplementDataError(
            f"Research CSV directory is missing: '{DATA_DIR}'."
        )
    csv_files = sorted(DATA_DIR.glob("*.csv"))
    missing_files = sorted(EXPECTED_CSV_FILENAMES - {path.name for path in csv_files})
    if missing_files:
        missing_paths = ", ".join(str(DATA_DIR / name) for name in missing_files)
        raise MaterialSupplementDataError(
            f"Missing required research CSV files: {missing_paths}."
        )
    if not csv_files:
        raise MaterialSupplementDataError(
            f"No research CSV files found in '{DATA_DIR}'."
        )

    paper_counts: dict[str, int] = {}
    material_counts: dict[str, int] = {m: 0 for m in MATERIAL_ALIASES.values()}

    for path in csv_files:
        filename = path.name
        paper_id = _paper_id(filename)
        paper_counts.setdefault(paper_id, 0)
        try:
            with path.open("r", encoding="utf-8-sig", newline="") as handle:
                reader = csv.DictReader(handle)
                _validate_headers(path, reader.fieldnames)
                raw_rows = list(reader)
        except (OSError, UnicodeError, csv.Error) as exc:
            raise MaterialSupplementDataError(
                f"Could not read research CSV '{path}': {exc}"
            ) from exc

        normalized_rows = [_source_columns(raw) for raw in raw_rows]
        material_not_studied = any(
            _is_not_studied_scope(
                _clean(row.get("parameter", "")),
                _clean(row.get("reported_value", "")),
            )
            for row in normalized_rows
        )

        for index, (raw, row) in enumerate(zip(raw_rows, normalized_rows), start=2):
            if not any(_clean(value) for value in raw.values()):
                continue
            material = _normalize_material(_clean(row.get("material", "") or ""))
            if material not in material_counts:
                raise MaterialSupplementDataError(
                    f"Unknown material '{material}' in '{path}' at row {index}."
                )
            parameter = _clean(row.get("parameter", "") or "")
            reported = _clean(row.get("reported_value", "") or "")
            if not parameter:
                raise MaterialSupplementDataError(
                    f"Missing parameter in '{path}' at row {index}."
                )
            category_source = _clean(row.get("category", "") or "")
            unit = _clean(row.get("unit", "") or "")
            sample = _clean(row.get("sample_or_conditions", "") or row.get("sample/material_form", "") or "")
            conditions = _clean(row.get("conditions_/_method", "") or "")
            source_details = _clean(row.get("source", "") or "")
            original_evidence_notes = _clean(row.get("evidence_status_/_notes", "") or "")
            is_later_supplement = paper_id in ("paper_3_supplement", "paper_4_supplement")
            source_paper = (
                original_evidence_notes if is_later_supplement
                else _clean(row.get("source_paper", "") or "")
            )
            source_section = _clean(row.get("source_section", "") or row.get("source_table", "") or "")
            original_reference = _clean(row.get("original_reference_in_paper", "") or "")
            doi = _doi(_clean(row.get("doi", "") or "")) or PAPER_DOIS.get(paper_id, "")
            notes = source_details if is_later_supplement else _clean(row.get("notes", "") or "")

            evidence = _evidence_status(reported, sample, conditions, notes, parameter)
            if material_not_studied and evidence == "Material-specific Result":
                evidence = "Not Applicable"

            validation_warnings = []
            if (
                reported
                and evidence not in ("Not Reported", "Not Applicable")
                and _is_numeric_unit(unit)
                and not re.search(r"\d", reported)
            ):
                validation_warnings.append(
                    f"Reported value '{reported}' is not numeric although its unit is '{unit}'."
                )
                evidence = "Requires Verification"

            record_key = f"{paper_id}|{filename}|{index}|{material}|{parameter}|{reported}|{source_paper}"
            record_id = "supp_" + hashlib.sha1(record_key.encode("utf-8")).hexdigest()[:16]
            category = _category(category_source, parameter)
            item = {
                "record_id": record_id,
                "paper_id": paper_id,
                "source_file": filename,
                "material": material,
                "category": category,
                "parameter": parameter,
                "reported_value": reported or None,
                "unit": unit,
                "sample_or_conditions": sample or None,
                "conditions": conditions or None,
                "source_paper": source_paper,
                "source_details": source_details or None,
                "original_evidence_status_notes": original_evidence_notes or None,
                "source_section_or_table": source_section or None,
                "original_reference": original_reference or None,
                "doi": doi or None,
                "notes": notes or None,
                "validation_warnings": validation_warnings,
                "evidence_status": evidence,
                "data_class": "Research",
            }
            records.append(item)
            paper_counts[paper_id] += 1
            material_counts[material] += 1

    if not records:
        raise MaterialSupplementDataError(
            f"No research records were loaded from CSV files in '{DATA_DIR}'."
        )

    categories = sorted({r["category"] for r in records})
    return {
        "csv_files": len(csv_files),
        "records": records,
        "paper_counts": paper_counts,
        "material_counts": material_counts,
        "categories": categories,
    }


def materials() -> dict[str, Any]:
    db = load_supplements()
    items = [{"id": m.lower().replace(" ", "_"), "name": m} for m in MATERIAL_ALIASES.values()]
    return {
        "data_class": "Research",
        "materials": items,
        "csv_files": db["csv_files"],
        "total_records": len(db["records"]),
        "paper_counts": db["paper_counts"],
        "material_counts": db["material_counts"],
    }


def parameters(material_id: str, category: str | None = None, q: str | None = None) -> dict[str, Any]:
    db = load_supplements()
    material = _normalize_material(material_id)
    if material not in MATERIAL_ALIASES.values():
        raise ValueError(f"Unknown material '{material_id}'")
    canonical_id = material.lower().replace(" ", "_")

    records = [r for r in db["records"] if r["material"].lower() == material.lower()]
    if category:
        records = [r for r in records if r["category"].lower() == category.lower()]
    if q:
        needle = q.lower()
        records = [
            r for r in records
            if needle in " ".join(str(r.get(k) or "") for k in (
                "parameter", "reported_value", "source_paper", "notes", "sample_or_conditions", "conditions"
            )).lower()
        ]
    return {
        "data_class": "Research",
        "material": material,
        "material_id": canonical_id,
        "total": len(records),
        "parameters": records,
        "categories": sorted({r["category"] for r in db["records"] if r["material"].lower() == material.lower()}),
    }

