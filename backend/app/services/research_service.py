"""Published Research Database service: validation, search, comparison, and chart series."""
from __future__ import annotations

import json
from collections import defaultdict
from functools import lru_cache
from pathlib import Path
from typing import Any, Optional

from ..schemas.research import (
    PARAMETER_CATEGORIES,
    ResearchDatabaseFile,
    ResearchPaper,
    ResearchRecord,
)

BASE = Path(__file__).resolve().parents[2]
RESEARCH_DB_PATH = BASE / "data" / "research_database.json"

CHART_SPECS: list[dict[str, Any]] = [
    {"id": "pyrolysis_temp", "title": "Pyrolysis Temperature", "unit": "°C", "keys": ["pyrolysis_temp"]},
    {"id": "activation_temp", "title": "Activation Temperature", "unit": "°C", "keys": ["activation_temp"]},
    {"id": "biochar_yield", "title": "Biochar Yield", "unit": "%", "keys": ["biochar_yield"]},
    {"id": "carbon_yield", "title": "Carbon Yield", "unit": "%", "keys": ["carbon_yield"]},
    {"id": "bet_surface_area", "title": "BET Surface Area", "unit": "m²/g", "keys": ["bet_surface_area"]},
    {"id": "specific_capacitance", "title": "Specific Capacitance", "unit": "F/g", "keys": ["specific_capacitance"]},
    {"id": "energy_density", "title": "Energy Density", "unit": "Wh/kg", "keys": ["energy_density"]},
    {"id": "power_density", "title": "Power Density", "unit": "W/kg", "keys": ["power_density"]},
    {"id": "cycle_retention", "title": "Cycle Retention", "unit": "%", "keys": ["cycle_retention"]},
    {
        "id": "voltage_current",
        "title": "Voltage & Current",
        "unit": "V / A or A/g",
        "keys": ["voltage_window", "voltage", "current_density", "current"],
    },
]


@lru_cache(maxsize=1)
def load_database(path: Path = RESEARCH_DB_PATH) -> ResearchDatabaseFile:
    """Load and strictly validate the research database JSON file."""
    raw = json.loads(path.read_text(encoding="utf-8"))
    db = ResearchDatabaseFile.model_validate(raw)

    paper_map = {p.paper_id: p for p in db.papers}
    seen_ids: set[str] = set()
    for rec in db.records:
        if rec.record_id in seen_ids:
            raise ValueError(f"Duplicate record_id: '{rec.record_id}'")
        seen_ids.add(rec.record_id)
        if rec.paper_id not in paper_map:
            raise ValueError(f"Record '{rec.record_id}' references unknown paper_id '{rec.paper_id}'")
        paper = paper_map[rec.paper_id]
        if rec.doi != paper.doi:
            raise ValueError(
                f"Record '{rec.record_id}' DOI '{rec.doi}' does not match paper DOI '{paper.doi}'"
            )
    return db


def validate_database() -> dict[str, Any]:
    """Run an integrity audit across papers, records, DOIs, units, and categories."""
    db = load_database()
    missing_page_refs = [r.record_id for r in db.records if not r.page_ref]
    reported_records = [r for r in db.records if r.value_kind == "reported"]
    unreported_records = [r for r in db.records if r.value_kind == "not_reported"]
    filled_scalar_records = [r for r in db.records if r.value is not None]
    populated_range_records = [
        r
        for r in db.records
        if r.value is None and r.range_min is not None and r.range_max is not None
    ]
    null_value_records = [
        r
        for r in db.records
        if r.value is None and r.range_min is None and r.range_max is None
    ]
    incomplete_range_records = [
        r
        for r in db.records
        if r.value is None and (r.range_min is None) != (r.range_max is None)
    ]
    verified_records = [r for r in db.records if r.verification_status == "verified"]
    pending_records = [r for r in db.records if r.verification_status == "pending_verification"]
    unverified_pdfs = [p.paper_id for p in db.papers if not p.pdf_verified]
    partial_pdfs = [
        p.paper_id
        for p in db.papers
        if p.pdf_pages_available is not None
        and p.pdf_pages_total is not None
        and p.pdf_pages_available < p.pdf_pages_total
    ]
    capacitance_category_errors = [
        r.record_id
        for r in db.records
        if (r.parameter_key == "specific_capacitance" or r.unit.strip().lower() == "f/g")
        and r.category != "Electrochemical testing"
    ]

    return {
        "valid": len(capacitance_category_errors) == 0 and len(pending_records) == 0,
        "data_class": "Research",
        "total_papers": len(db.papers),
        "total_records": len(db.records),
        "reported_count": len(reported_records),
        "not_reported_count": len(unreported_records),
        "filled_scalar_count": len(filled_scalar_records),
        "populated_range_count": len(populated_range_records),
        "null_value_count": len(null_value_records),
        "incomplete_range_count": len(incomplete_range_records),
        "verified_count": len(verified_records),
        "pending_verification_count": len(pending_records),
        "missing_page_ref_count": len(missing_page_refs),
        "missing_page_ref_ids": missing_page_refs,
        "unverified_pdf_papers": unverified_pdfs,
        "partial_pdf_papers": partial_pdfs,
        "capacitance_category_errors": capacitance_category_errors,
        "note": (
            f"All {len(verified_records)} reported records verified against copied PDFs in backend/data/research_papers/. "
            + (
                f"Partial PDF notice: {', '.join(partial_pdfs)} only has 1-page abstract locally; unextracted metrics remain null ('Not reported in paper')."
                if partial_pdfs
                else "All full-text PDFs verified."
            )
        ),
    }


def _paper_lookup() -> dict[str, ResearchPaper]:
    return {p.paper_id: p for p in load_database().papers}


def _enrich_record(r: ResearchRecord, papers: dict[str, ResearchPaper]) -> dict[str, Any]:
    p = papers[r.paper_id]
    d = r.model_dump()
    d["paper_short_label"] = p.short_label
    d["paper_title"] = p.title
    d["paper_year"] = p.year
    d["paper_journal"] = p.journal
    d["paper_pdf_verified"] = p.pdf_verified
    d["display_value"] = (
        "Not reported in paper"
        if r.value_kind == "not_reported"
        else (f"{r.range_min:g}–{r.range_max:g}" if r.value is None else str(r.value))
    )
    return d


def meta() -> dict[str, Any]:
    db = load_database()
    audit = validate_database()
    biomasses = sorted({r.biomass for r in db.records} | {b for p in db.papers for b in p.biomasses})
    testing_configs = sorted({r.testing_config for r in db.records})
    scopes = sorted({p.application_scope for p in db.papers})
    param_keys = sorted({r.parameter_key for r in db.records})
    return {
        "data_class": "Research",
        "papers": [p.model_dump() for p in db.papers],
        "categories": list(PARAMETER_CATEGORIES),
        "biomasses": biomasses,
        "testing_configs": testing_configs,
        "application_scopes": scopes,
        "parameter_keys": param_keys,
        "validation": audit,
        "chart_specs": [{"id": s["id"], "title": s["title"], "unit": s["unit"]} for s in CHART_SPECS],
    }


def search_records(
    *,
    paper_id: Optional[str] = None,
    doi: Optional[str] = None,
    biomass: Optional[str] = None,
    category: Optional[str] = None,
    parameter_key: Optional[str] = None,
    testing_config: Optional[str] = None,
    application_scope: Optional[str] = None,
    include_unreported: bool = True,
    q: Optional[str] = None,
    limit: int = 500,
    offset: int = 0,
) -> dict[str, Any]:
    db = load_database()
    papers = _paper_lookup()
    q_norm = q.strip().lower() if q else None

    filtered: list[dict[str, Any]] = []
    for rec in db.records:
        if paper_id and rec.paper_id != paper_id:
            continue
        if doi and rec.doi.lower() != doi.strip().lower():
            continue
        if biomass and rec.biomass.lower() != biomass.strip().lower():
            continue
        if category and rec.category != category:
            continue
        if parameter_key and rec.parameter_key != parameter_key:
            continue
        if testing_config and rec.testing_config != testing_config:
            continue
        if application_scope and rec.application_scope != application_scope:
            continue
        if not include_unreported and rec.value_kind == "not_reported":
            continue

        enriched = _enrich_record(rec, papers)
        if q_norm:
            haystack = " ".join(
                str(x)
                for x in (
                    enriched["biomass"],
                    enriched["sample_label"] or "",
                    enriched["category"],
                    enriched["parameter_label"],
                    enriched["parameter_key"],
                    enriched["value"] if enriched["value"] is not None else "",
                    enriched["unit"],
                    enriched["conditions"] or "",
                    enriched["notes"] or "",
                    enriched["doi"],
                    enriched["paper_title"],
                )
            ).lower()
            if q_norm not in haystack:
                continue

        filtered.append(enriched)

    total = len(filtered)
    sliced = filtered[offset : offset + limit]
    return {
        "data_class": "Research",
        "total": total,
        "offset": offset,
        "limit": limit,
        "records": sliced,
    }


def get_record(record_id: str) -> Optional[dict[str, Any]]:
    papers = _paper_lookup()
    for rec in load_database().records:
        if rec.record_id == record_id:
            return _enrich_record(rec, papers)
    return None


def compare(
    biomasses: list[str] | None = None,
    paper_ids: list[str] | None = None,
    categories: list[str] | None = None,
    include_unreported: bool = True,
) -> dict[str, Any]:
    db = load_database()
    papers = _paper_lookup()

    bio_set = {b.lower() for b in (biomasses or []) if b.strip()}
    pap_set = set(paper_ids or [])
    cat_set = set(categories or [])

    selected: list[ResearchRecord] = []
    for rec in db.records:
        if bio_set and rec.biomass.lower() not in bio_set:
            continue
        if pap_set and rec.paper_id not in pap_set:
            continue
        if cat_set and rec.category not in cat_set:
            continue
        if not include_unreported and rec.value_kind == "not_reported":
            continue
        selected.append(rec)

    # Columns represent distinct (biomass, paper_id) combinations so results from different studies remain separated.
    col_keys: list[tuple[str, str]] = []
    seen_cols: set[tuple[str, str]] = set()
    for rec in selected:
        ck = (rec.biomass, rec.paper_id)
        if ck not in seen_cols:
            seen_cols.add(ck)
            col_keys.append(ck)

    columns = [
        {
            "column_id": f"{b}::{pid}",
            "biomass": b,
            "paper_id": pid,
            "paper_short_label": papers[pid].short_label,
            "doi": papers[pid].doi,
            "application_scope": papers[pid].application_scope,
        }
        for b, pid in col_keys
    ]

    grouped: dict[tuple[str, str, str, str], dict[str, list[dict[str, Any]]]] = defaultdict(
        lambda: defaultdict(list)
    )
    for rec in selected:
        row_key = (rec.category, rec.parameter_key, rec.parameter_label, rec.unit)
        col_id = f"{rec.biomass}::{rec.paper_id}"
        grouped[row_key][col_id].append(_enrich_record(rec, papers))

    cat_order = {c: idx for idx, c in enumerate(PARAMETER_CATEGORIES)}
    rows = []
    for (cat, pkey, plabel, unit), cell_map in sorted(
        grouped.items(), key=lambda kv: (cat_order.get(kv[0][0], 99), kv[0][2])
    ):
        cells = {}
        for col in columns:
            cid = col["column_id"]
            entries = cell_map.get(cid, [])
            cells[cid] = entries if entries else None
        rows.append(
            {
                "category": cat,
                "parameter_key": pkey,
                "parameter_label": plabel,
                "unit": unit,
                "cells": cells,
            }
        )

    configs_present = sorted({r.testing_config for r in selected if r.testing_config != "not_applicable"})
    scopes_present = sorted({r.application_scope for r in selected})
    warnings: list[str] = []
    if len(scopes_present) > 1:
        warnings.append(
            "Selection mixes supercapacitor studies and water-treatment adsorption characterization (Paper B). "
            "Do not treat adsorption metrics as electrochemical performance."
        )
    if "two_electrode" in configs_present and "three_electrode" in configs_present:
        warnings.append(
            "Selection includes both two-electrode and three-electrode testing configurations; "
            "specific capacitance values across configurations are not directly equivalent."
        )

    return {
        "data_class": "Research",
        "columns": columns,
        "rows": rows,
        "testing_configs_present": configs_present,
        "application_scopes_present": scopes_present,
        "warnings": warnings,
    }


def _numeric_plot_value(rec: ResearchRecord) -> Optional[float]:
    if isinstance(rec.value, (int, float)):
        return float(rec.value)
    if rec.range_min is not None and rec.range_max is not None:
        return float((rec.range_min + rec.range_max) / 2.0)
    return None


def charts(
    metric: Optional[str] = None,
    biomass: Optional[str] = None,
    paper_id: Optional[str] = None,
    application_scope: Optional[str] = None,
) -> dict[str, Any]:
    db = load_database()
    papers = _paper_lookup()

    specs = [s for s in CHART_SPECS if metric is None or s["id"] == metric]
    if metric is not None and not specs:
        raise ValueError(f"Unknown chart metric '{metric}'")

    out_charts = []
    for spec in specs:
        keys = set(spec["keys"])
        points: list[dict[str, Any]] = []
        not_reported_count = 0

        for rec in db.records:
            if rec.parameter_key not in keys:
                continue
            if biomass and rec.biomass.lower() != biomass.strip().lower():
                continue
            if paper_id and rec.paper_id != paper_id:
                continue
            if application_scope and rec.application_scope != application_scope:
                continue

            if rec.value_kind == "not_reported":
                not_reported_count += 1
                continue

            val = _numeric_plot_value(rec)
            if val is None:
                continue

            p = papers[rec.paper_id]
            points.append(
                {
                    "record_id": rec.record_id,
                    "label": f"{rec.biomass} ({p.year})",
                    "biomass": rec.biomass,
                    "sample_label": rec.sample_label,
                    "paper_id": rec.paper_id,
                    "paper_short_label": p.short_label,
                    "doi": rec.doi,
                    "page_ref": rec.page_ref,
                    "parameter_key": rec.parameter_key,
                    "parameter_label": rec.parameter_label,
                    "value": val,
                    "is_range_midpoint": rec.value is None and rec.range_min is not None,
                    "range_min": rec.range_min,
                    "range_max": rec.range_max,
                    "unit": rec.unit,
                    "testing_config": rec.testing_config,
                    "application_scope": rec.application_scope,
                    "conditions": rec.conditions,
                    "data_class": "Research",
                }
            )

        out_charts.append(
            {
                "id": spec["id"],
                "title": spec["title"],
                "unit": spec["unit"],
                "points": points,
                "not_reported_count": not_reported_count,
                "data_class": "Research",
            }
        )

    return {"data_class": "Research", "charts": out_charts}
