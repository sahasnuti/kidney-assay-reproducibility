# Assay-dependent kidney-function thresholds
Exploratory secondary analysis, November 30, 2026.

## What changed at eGFR 60

The Jaffé and enzymatic assays placed 108 of 3,043 draws (3.55%) on opposite sides of 60 mL/min/1.73 m² with the 2021 creatinine-only equation. With the same measured cystatin C added to each calculation, 58 draws (1.91%) disagreed. The paired difference was −1.64 percentage points (patient-cluster bootstrap 95% CI −2.54 to −0.78). Of the original disagreements, 102 resolved and six persisted. Another 52 draws disagreed only when cystatin C was included. The mean absolute gap fell from 4.24 to 1.86 mL/min/1.73 m². The numeric gap and a threshold decision capture different aspects of robustness.

At thresholds 45, 30 and 15, disagreement counts were 66 vs 30, 36 vs 26 and 14 vs 5. The primary difference was −2.36 percentage points when each patient was equally weighted. A first-draw check had 51 vs 19 disagreements in 1,191 eligible first draws. The continuous-gap and first-draw checks were added during implementation and are descriptive.

## How many disagreements would rechecking catch?

| Jaffé eGFR band | Additional tests | Disagreements captured | Missed |
|---|---:|---:|---:|
| 55–65, published outpatient numeric band | 68/979 (6.9%) | 20/34 (58.8%) | 14 |
| 53–71, fitted asymmetric | 130/979 (13.3%) | 30/34 (88.2%) | 4 |
| 49–71, fitted symmetric | 157/979 (16.0%) | 32/34 (94.1%) | 2 |

Held-out set: 358 patients. Training set: 834 separate patients. The asymmetric band’s capture CI was 76.7%–97.2%. It fell short of the 90% target on the held-out set. Compared with 55–65, it caught ten more disagreements with 62 additional rechecks. The published rule also used clinical exclusions that were not evaluated here. This is an assessment of how the numeric band transfers to a hospital cohort. The fitted bands need independent validation.

## Data, reproducibility and provenance

Rajdl D, Fait Dvořáková L, Bršlicová K, Kukrálová S, Prokop P. University Hospital Pilsen simultaneous creatinine and cystatin C measurements. Mendeley Data, version 2 (July 2026), CC BY 4.0. https://doi.org/10.17632/6dsfdsjcf9.2. Both source files are included unmodified and their repository checksums are verified by the analysis script. Four of 3,047 draws failed valid positive complete lab criteria. The analysis contains 3,043 draws from 1,192 patients. The repository describes inpatient/emergency samples at one site using one Roche Cobas analyzer family. Data were retrieved November 30, 2026.

Run `node run.mjs` with Node.js 22 or newer (tested on v26.13.1). The script verifies checksums, input parsing, unique patient/draw keys, nonoverlapping splits, and both eGFR formulas against independent branch calculations. It recreates results.json and threshold_results.csv. The cluster bootstrap uses 4,000 fixed-seed resamples. See ANALYSIS_PROTOCOL.md for the dated plan.

## Scope and disclosure

Assay-dependent eGFR classification, combined-marker equations and reflex retesting are established. This study holds cystatin C fixed while switching the creatinine assay, identifies newly introduced and resolved disagreements, and measures retesting tradeoffs with held-out patients. The source dataset already addresses marker discordance and drug interference. This analysis evaluates a distinct paired endpoint but the novelty search is focused rather than systematic.

Both creatinine measurements are routine assays. Without measured GFR or a reference creatinine measurement, the analysis cannot identify which classification was more accurate. No treatment, outcome, cost, or chronic kidney disease diagnosis was observed. The dataset contains no creatine concentration, so differences cannot be attributed to creatine conversion. Your organic chemistry work informs the measurement question. The computational result is a separate clinical laboratory methods pilot.

References:
- Inker et al. https://doi.org/10.1056/NEJMoa2102953 and NIDDK adult GFR equations https://www.niddk.nih.gov/research-funding/research-programs/kidney-clinical-research-epidemiology/laboratory/glomerular-filtration-rate-equations/adults.
- Prior reflex testing protocol https://doi.org/10.1093/labmed/lmy062.
- Prior eGFR methods comparison https://doi.org/10.62838/jccm-2026-0007.
- KDIGO 2024 guideline https://kdigo.org/guidelines/ckd-evaluation-and-management/.
- Consensus retrieved relevant literature. Scholar Sidekick verified the three cited journal DOIs and returned no retraction flags. Perplexity was not used. AI assisted with research, coding, and reporting. No independent cohort was validated.

