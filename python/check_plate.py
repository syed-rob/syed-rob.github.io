"""Run the qPCR pipeline's quality checks on a plate sent from the web page.

The page calls check() with the wells as JSON. The checks themselves are
qpcr/qc.py, copied unchanged from github.com/syed-rob/qpcr-pipeline.
"""
import json

import pandas as pd

from qpcr import qc


def check(wells_json: str) -> str:
    wells = pd.DataFrame(json.loads(wells_json))
    results = pd.DataFrame({
        "Well Position": wells["well"],
        "Sample Name": wells["sample"],
        "Target Name": wells["target"],
        "Task": wells["task"],
        "Ct": pd.to_numeric(wells["ct"]),
        "Tm1": pd.to_numeric(wells["tm"]),
        "Amp Status": wells["ct"].isna().map({True: "No Amp", False: "Amp"}),
    })
    flags = qc.run_all(results)
    return json.dumps([{"level": f.level, "check": f.check, "where": f.where,
                        "message": f.message} for f in flags])
