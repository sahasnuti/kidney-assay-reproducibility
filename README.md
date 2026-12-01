# Kidney assay reproducibility

Exploratory secondary analysis of 3,043 paired draws from 1,192 patients in Pilsen. At eGFR 60, Jaffé and enzymatic assays disagreed in 108 draws with the creatinine-only equation and 58 with the combined equation. The paired difference was −1.64 percentage points (95% patient-cluster CI −2.54 to −0.78). Of the original disagreements, 102 resolved and six persisted. Another 52 appeared. The numeric assay gap shrank in all 52 newly disagreeing draws.

## Reproduce

Use Node 22 or newer.

```sh
node fetch-data.mjs
node run.mjs
```

The downloader retrieves the fixed public release and verifies SHA-256. The script regenerates the aggregate results in results/. The original protocol, original study report, and later exploratory analysis are identified in WORKFLOW_AUDIT.md.

Data: Rajdl et al., Mendeley Data version 2, CC BY 4.0. https://doi.org/10.17632/6dsfdsjcf9.2. The patient-level tables are available from the original repository and are excluded from this Git repository.

One hospital and one analyzer family were evaluated. The study measures assay agreement rather than accuracy against measured GFR. It contains no creatine concentrations, clinical outcomes or external-site validation.

Manuscript handoff: https://github.com/sahasnuti/kidney-assay-manuscript-handoff.

An example GitHub Actions workflow is provided in reproduce-workflow.example.yml.
