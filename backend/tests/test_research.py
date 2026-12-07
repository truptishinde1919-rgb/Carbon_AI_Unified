import warnings; warnings.filterwarnings("ignore")
import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.main import app
from app.schemas.research import PARAMETER_CATEGORIES, ResearchRecord
from app.services import material_supplements_service

c = TestClient(app)


def test_material_csv_supplements_integrate_all_four_datasets():
    listing = c.get("/api/materials").json()
    assert listing["csv_files"] == 16
    assert listing["total_records"] == 351
    assert listing["paper_counts"] == {
        "paper_1": 183,
        "paper_2_supplement": 73,
        "paper_3_supplement": 49,
        "paper_4_supplement": 46,
    }
    assert listing["material_counts"] == {
        "Coconut Husk": 73,
        "Coconut Shell": 92,
        "Rice Husk": 91,
        "Sugarcane Bagasse": 95,
    }


def test_material_parameters_are_material_specific_and_searchable():
    husk = c.get("/api/materials/coconut_husk/parameters").json()
    rice = c.get("/api/materials/rice_husk/parameters").json()
    shell = c.get("/api/materials/coconut_shell/parameters").json()
    bagasse = c.get("/api/materials/sugarcane_bagasse/parameters").json()

    assert husk["total"] == 73
    assert rice["total"] == 91
    assert shell["total"] == 92
    assert bagasse["total"] == 95
    assert all(r["material"] == "Coconut Husk" for r in husk["parameters"])
    assert all(r["material"] == "Rice Husk" for r in rice["parameters"])

    first = next(r for r in husk["parameters"] if r["evidence_status"] == "Not Reported")
    assert first["reported_value"] == "Not Reported"

    filtered = c.get(
        "/api/materials/coconut_husk/parameters",
        params={"category": "Pyrolysis / Carbonization"},
    ).json()
    assert filtered["total"] > 0
    assert all(r["category"] == "Pyrolysis / Carbonization" for r in filtered["parameters"])

    assert c.get("/api/materials/unknown/parameters").status_code == 404


def test_material_ids_accept_case_and_separator_aliases():
    for alias in ("rice_husk", "rice-husk", "Rice%20Husk"):
        result = c.get(f"/api/materials/{alias}/parameters")
        assert result.status_code == 200
        assert result.json()["material_id"] == "rice_husk"
        assert result.json()["material"] == "Rice Husk"


def test_supplement_values_and_evidence_status_match_source_semantics():
    rice = c.get("/api/materials/rice_husk/parameters").json()["parameters"]
    bagasse = c.get("/api/materials/sugarcane_bagasse/parameters").json()["parameters"]
    husk = c.get("/api/materials/coconut_husk/parameters").json()["parameters"]

    rice_bet = next(r for r in rice if r["source_file"] == "Rice_Husk_Paper2_Supplement.csv" and r["parameter"] == "BET surface area")
    assert rice_bet["reported_value"] == "749.51"
    assert rice_bet["unit"] == "m²/g"
    assert rice_bet["doi"] == "10.1016/j.matpr.2022.05.413"
    assert rice_bet["original_reference"] is None
    assert rice_bet["notes"] == "Only information visible in the supplied article excerpt is transcribed. Not Reported does not mean zero."

    bagasse_carbon = next(r for r in bagasse if r["source_file"] == "Sugarcane_Bagasse_Paper2_Supplement.csv" and r["parameter"] == "Carbon (C)")
    assert bagasse_carbon["reported_value"] == "24.7"
    assert bagasse_carbon["evidence_status"] != "Not Reported"

    study_wide = next(r for r in husk if r["source_file"] == "Coconut_Husk_Paper3_Supplement.csv" and r["parameter"] == "Carbonization temperature")
    assert study_wide["reported_value"] == "300–800"
    assert study_wide["evidence_status"] == "Study-wide Condition"
    assert study_wide["source_paper"].startswith("Aworn, A.; Thiravetyan")
    assert study_wide["source_details"] == "Reported study-wide range; not a material-specific optimum."

    not_studied = next(r for r in husk if r["source_file"] == "Coconut_Husk_Paper3_Supplement.csv" and r["parameter"] == "Material inclusion")
    assert not_studied["evidence_status"] == "Not Applicable"

    excerpt_unreported = next(
        r for r in husk
        if r["source_file"] == "Coconut_Husk_Paper3_Supplement.csv" and r["parameter"] == "BET surface area"
    )
    assert excerpt_unreported["reported_value"] == "Not reported in supplied excerpt"
    assert excerpt_unreported["evidence_status"] == "Not Reported"


def test_paper_scope_excludes_materials_explicitly_not_studied():
    for material_id in ("coconut_husk", "coconut_shell"):
        rows = c.get(f"/api/materials/{material_id}/parameters").json()["parameters"]
        paper_four = [
            row for row in rows
            if row["source_file"].endswith("Paper4_Supplement.csv")
        ]
        scope = next(row for row in paper_four if row["parameter"] == "Material studied")
        feed_moisture = next(row for row in paper_four if row["parameter"] == "Feed moisture")
        assert scope["reported_value"] == "No"
        assert scope["evidence_status"] == "Not Applicable"
        assert feed_moisture["evidence_status"] == "Not Applicable"
        assert all(row["evidence_status"] != "Material-specific Result" for row in paper_four)


def test_fly_ash_and_bottom_ash_records_keep_their_evidence_context():
    rice = c.get("/api/materials/rice_husk/parameters").json()["parameters"]
    bagasse = c.get("/api/materials/sugarcane_bagasse/parameters").json()["parameters"]
    rice_ash = next(row for row in rice if row["sample_or_conditions"] == "Rice husk fly ash")
    bagasse_ash = next(row for row in bagasse if row["sample_or_conditions"] == "Bagasse bottom ash")

    assert rice_ash["evidence_status"] == "Requires Verification"
    assert rice_ash["source_file"] == "Rice_Husk_Paper3_Supplement.csv"
    assert bagasse_ash["evidence_status"] == "Requires Verification"
    assert bagasse_ash["source_file"] == "Sugarcane_Bagasse_Paper3_Supplement.csv"


def test_supplement_dois_are_preserved_for_papers_two_through_four():
    cases = (
        ("sugarcane_bagasse", "Sugarcane_Bagasse_Paper2_Supplement.csv", "10.1016/j.matpr.2022.05.413"),
        ("rice_husk", "Rice_Husk_Paper3_Supplement.csv", "10.1016/j.jaap.2008.04.007"),
        ("sugarcane_bagasse", "Sugarcane_Bagasse_Paper4_Supplement.csv", "10.1016/j.biortech.2008.01.041"),
    )
    for material_id, source_file, doi in cases:
        rows = c.get(f"/api/materials/{material_id}/parameters").json()["parameters"]
        record = next(row for row in rows if row["source_file"] == source_file)
        assert record["doi"] == doi


def test_research_csv_loader_reports_missing_files_and_invalid_headers(tmp_path, monkeypatch):
    monkeypatch.setattr(material_supplements_service, "DATA_DIR", tmp_path)
    monkeypatch.setattr(material_supplements_service, "EXPECTED_CSV_FILENAMES", {"required.csv"})
    material_supplements_service.load_supplements.cache_clear()
    with pytest.raises(material_supplements_service.MaterialSupplementDataError, match="required.csv"):
        material_supplements_service.load_supplements()

    (tmp_path / "required.csv").write_text("Material,Wrong column\nRice Husk,value\n", encoding="utf-8")
    material_supplements_service.load_supplements.cache_clear()
    with pytest.raises(material_supplements_service.MaterialSupplementDataError, match="reported_value"):
        material_supplements_service.load_supplements()
    (tmp_path / "required.csv").write_text(
        "Material,Parameter,Reported_Value\n",
        encoding="utf-8",
    )
    material_supplements_service.load_supplements.cache_clear()
    with pytest.raises(material_supplements_service.MaterialSupplementDataError, match="No research records"):
        material_supplements_service.load_supplements()
    material_supplements_service.load_supplements.cache_clear()


def test_invalid_numeric_value_is_preserved_and_flagged_for_verification(tmp_path, monkeypatch):
    monkeypatch.setattr(material_supplements_service, "DATA_DIR", tmp_path)
    monkeypatch.setattr(material_supplements_service, "EXPECTED_CSV_FILENAMES", {"rice.csv"})
    (tmp_path / "rice.csv").write_text(
        "Material,Parameter,Reported_Value,Unit\nrice_husk,Moisture content,unknown,%\n",
        encoding="utf-8",
    )
    material_supplements_service.load_supplements.cache_clear()
    result = material_supplements_service.load_supplements()
    record = result["records"][0]
    assert record["material"] == "Rice Husk"
    assert record["reported_value"] == "unknown"
    assert record["unit"] == "%"
    assert record["evidence_status"] == "Requires Verification"
    assert "not numeric" in record["validation_warnings"][0]
    material_supplements_service.load_supplements.cache_clear()


def test_coconut_shell_values_ranges_and_repeated_metrics_remain_separate():
    rows = c.get("/api/materials/coconut_shell/parameters").json()["parameters"]
    source_rows = [r for r in rows if r["source_file"] == "Coconut_Shell.csv"]

    for parameter, value, unit in (
        ("Carbon (C)", "48.63", "wt%"),
        ("Hydrogen (H)", "6.51", "wt%"),
        ("Moisture content", "8.21", "%"),
    ):
        assert any(r["parameter"] == parameter and r["reported_value"] == value and r["unit"] == unit for r in source_rows)

    bet = [r for r in source_rows if r["parameter"] == "BET surface area"]
    assert {r["reported_value"] for r in bet} >= {"183", "21.40"}
    temperatures = [r for r in source_rows if r["parameter"] == "Pyrolysis/carbonization temperature"]
    assert {r["reported_value"] for r in temperatures} >= {"850", "400\u2013800"}
    assert len({r["record_id"] for r in bet}) == len(bet)


def test_material_supplement_categories_keep_physical_properties_and_sc_records_distinct():
    husk = c.get("/api/materials/coconut_husk/parameters").json()
    rice = c.get("/api/materials/rice_husk/parameters").json()
    assert "Physical Properties" in husk["categories"]
    assert "Applicability / Study Scope" in husk["categories"]
    assert all(r["category"] == "Physical Properties" for r in husk["parameters"] if r["parameter"] in ("Bulk density", "Particle size"))
    assert all(
        r["category"] == "Supercapacitor Performance"
        for r in rice["parameters"]
        if r["parameter"] == "Specific capacitance"
    )
    rice_moisture = next(r for r in rice["parameters"] if r["parameter"] == "Moisture content" and r["doi"])
    assert rice_moisture["doi"] == "10.4491/eer.2022.100"
    assert rice_moisture["source_paper"]


def test_research_meta_has_three_papers_and_nine_categories():
    m = c.get("/api/research/meta").json()
    assert m["data_class"] == "Research"
    assert len(m["papers"]) == 3
    dois = {p["doi"] for p in m["papers"]}
    assert {
        "10.3390/nano12203555",
        "10.33545/2664844X.2025.v7.i3a.311",
        "10.20964/2018.12.19",
    } == dois
    assert all(p["pdf_verified"] is True for p in m["papers"])
    assert m["categories"] == list(PARAMETER_CATEGORIES)
    assert len(m["categories"]) == 9
    assert len(m["chart_specs"]) == 10


def test_107_fg_capacitance_must_be_electrochemical_testing():
    with pytest.raises(ValidationError, match="Electrochemical testing"):
        ResearchRecord(
            record_id="bad_107",
            paper_id="paper_a_2022",
            doi="10.3390/nano12203555",
            source_url="https://doi.org/10.3390/nano12203555",
            biomass="Sugarcane Bagasse",
            category="Chemical activation",
            parameter_key="specific_capacitance",
            parameter_label="Specific capacitance",
            value=107,
            unit="F/g",
            testing_config="three_electrode",
            application_scope="supercapacitor",
            page_ref="p. 10 (Sec. 3.5)",
            value_kind="reported",
            verification_status="verified",
        )

    rec = c.get("/api/research/records/pa_ac_107_csp").json()
    assert rec["value"] == 107
    assert rec["unit"] == "F/g"
    assert rec["category"] == "Electrochemical testing"
    assert rec["testing_config"] == "three_electrode"
    assert rec["verification_status"] == "verified"
    assert "p. 10" in rec["page_ref"]


def test_water_treatment_study_cannot_use_supercapacitor_testing_config():
    with pytest.raises(ValidationError, match="water-treatment adsorption"):
        ResearchRecord(
            record_id="bad_wt",
            paper_id="paper_b_2025",
            doi="10.33545/2664844X.2025.v7.i3a.311",
            source_url="https://doi.org/10.33545/2664844X.2025.v7.i3a.311",
            biomass="Coconut Shell",
            category="Activated carbon characterization",
            parameter_key="methylene_blue_adsorption_capacity",
            parameter_label="Methylene blue adsorption capacity",
            value=80,
            unit="mg/g-Lt",
            testing_config="two_electrode",
            application_scope="water_treatment_adsorption",
            page_ref="PDF p. 1",
            value_kind="reported",
            verification_status="verified",
        )


def test_validate_endpoint_passes_with_zero_pending_and_zero_missing_pages():
    v = c.get("/api/research/validate").json()
    assert v["valid"] is True
    assert v["capacitance_category_errors"] == []
    assert v["pending_verification_count"] == 0
    assert v["missing_page_ref_count"] == 0
    assert v["total_papers"] == 3
    assert v["verified_count"] > 80
    assert v["partial_pdf_papers"] == []
    paper_c = next(p for p in c.get("/api/research/meta").json()["papers"] if p["paper_id"] == "paper_c_2018")
    assert paper_c["pdf_pages_available"] == paper_c["pdf_pages_total"] == 13


def test_research_audit_counts_range_only_records_as_populated():
    v = c.get("/api/research/validate").json()
    records = c.get("/api/research/records", params={"limit": 500}).json()["records"]
    assert v["populated_range_count"] == sum(
        r["value"] is None and r["range_min"] is not None and r["range_max"] is not None
        for r in records
    )
    assert v["null_value_count"] == sum(
        r["value"] is None and r["range_min"] is None and r["range_max"] is None
        for r in records
    )
    assert v["incomplete_range_count"] == sum(
        r["value"] is None and (r["range_min"] is None) != (r["range_max"] is None)
        for r in records
    )


def test_paper_c_full_text_values_and_reported_ranges():
    result = c.get("/api/research/records", params={"paper_id": "paper_c_2018", "limit": 500}).json()
    records = {r["record_id"]: r for r in result["records"]}
    assert result["total"] == 100

    assert records["pc_pyro_temp_nr"]["value"] == 600
    assert records["pc_pyro_temp_nr"]["unit"] == "\u00b0C"
    assert records["pc_tga_dtg_peak"]["value"] == 321.8
    assert "TGA/DTG" in records["pc_tga_dtg_peak"]["conditions"]
    assert records["pc_precarbon_temp"]["value"] == 250
    assert records["pc_chemical_ratio"]["value"] == "1:1/4"
    assert records["pc_phys_duration"]["value"] == 2.5
    assert records["pc_electrolyte_conc"]["value"] == 1
    assert records["pc_cv_scan_rate"]["value"] == 1

    assert {
        r["sample_label"]: r["value"]
        for r in result["records"]
        if r["parameter_key"] == "specific_capacitance"
    } == {"ACC-750": 98, "ACC-800": 136, "ACC-850": 175, "ACC-900": 184}
    assert records["pc_ed_nr"]["value"] == 6.4
    assert records["pc_pd_nr"]["value"] == 46.17
    assert "calculated" in records["pc_ed_nr"]["notes"]
    assert records["pc_biochar_yield_nr"]["value"] is None

    xrd_area = records["pc_bet_range"]
    assert xrd_area["parameter_key"] == "xrd_surface_area"
    assert xrd_area["value"] is None
    assert (xrd_area["range_min"], xrd_area["range_max"]) == (823, 1033.2)
    assert records["pc_xrd_sa_acc900_sec33"]["value"] == 103.2
    assert "conflicting" in records["pc_xrd_sa_acc900_sec33"]["notes"].lower()


def test_search_and_filter_endpoints():
    pa_bm = c.get("/api/research/records", params={"paper_id": "paper_a_2022", "category": "Ball milling"}).json()
    assert pa_bm["total"] == 3
    assert {r["value"] for r in pa_bm["records"]} == {600, 1200, 1800}

    pb_reported = c.get("/api/research/records", params={"paper_id": "paper_b_2025", "include_unreported": False}).json()
    assert pb_reported["total"] == 56  # 5 feedstocks x 11 metrics + Coconut Shell 96% MB removal
    assert all(r["application_scope"] == "water_treatment_adsorption" for r in pb_reported["records"])

    nr = c.get("/api/research/records/pa_biochar_yield_nr").json()
    assert nr["value"] is None
    assert nr["display_value"] == "Not reported in paper"
    assert nr["verification_status"] == "not_reported"

    assert c.get("/api/research/records/does_not_exist").status_code == 404


def test_compare_preserves_scope_and_electrode_config_warnings():
    cmp = c.post(
        "/api/research/compare",
        json={"biomasses": ["Sugarcane Bagasse", "Coconut Shell", "Coconut Husk"]},
    ).json()
    assert cmp["data_class"] == "Research"
    assert len(cmp["columns"]) == 3
    assert len(cmp["warnings"]) == 2  # supercapacitor vs water-treatment + 2E vs 3E


def test_charts_return_ten_metrics_with_units():
    ch = c.get("/api/research/charts").json()
    assert ch["data_class"] == "Research"
    assert len(ch["charts"]) == 10

    csp_chart = next(x for x in ch["charts"] if x["id"] == "specific_capacitance")
    assert csp_chart["unit"] == "F/g"
    vals = {(p["record_id"], p["value"], p["testing_config"]) for p in csp_chart["points"]}
    assert ("pa_ac_107_csp", 107.0, "three_electrode") in vals
    assert ("pa_bm12_3e_csp", 257.0, "three_electrode") in vals
    assert ("pa_bm12_2e_csp_025", 110.0, "two_electrode") in vals
    assert ("pc_csp", 184.0, "two_electrode") in vals

    ed_chart = next(x for x in ch["charts"] if x["id"] == "energy_density")
    assert any(p["value"] == 27.9 for p in ed_chart["points"])

    ret_chart = next(x for x in ch["charts"] if x["id"] == "cycle_retention")
    assert any(p["value"] == 93.5 for p in ret_chart["points"])
    assert any(p["value"] == 94.3 for p in ret_chart["points"])

    assert c.get("/api/research/charts", params={"metric": "nonexistent"}).status_code == 422
