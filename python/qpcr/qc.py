"""Quality control checks on a qPCR run.

Each check returns a list of :class:`Flag` objects rather than printing or
raising, so the caller decides what to do with them. The thresholds are the
usual ones from MIQE and the instrument's own documentation, and all of them
can be overridden.
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np
import pandas as pd

# Default thresholds.
MAX_REPLICATE_SD = 0.5      # cycles; above this, replicates disagree
MIN_CQ_CONFIDENCE = 0.80    # instrument's own confidence in the Ct call
MAX_TM_SPREAD = 1.0         # degrees C; wider means mixed products
NTC_MIN_CT = 35.0           # a no-template control should amplify later than this


@dataclass
class Flag:
    """One QC problem found in a run."""

    level: str      # "warn" or "fail"
    check: str
    where: str
    message: str

    def __str__(self) -> str:
        return f"[{self.level.upper():4s}] {self.check}: {self.where} - {self.message}"


def check_amp_status(results: pd.DataFrame) -> list[Flag]:
    """Flag wells the instrument could not call as amplifying."""
    flags: list[Flag] = []
    if "Amp Status" not in results.columns:
        return flags
    for _, row in results.iterrows():
        status = str(row.get("Amp Status", "")).strip()
        if status and status.lower() != "amp":
            flags.append(Flag(
                "warn", "amp_status", str(row.get("Well Position", "?")),
                f"instrument reported {status!r}",
            ))
    return flags


def check_cq_confidence(results: pd.DataFrame,
                        minimum: float = MIN_CQ_CONFIDENCE) -> list[Flag]:
    """Flag wells whose Ct the instrument is not confident about."""
    flags: list[Flag] = []
    if "Cq Conf" not in results.columns:
        return flags
    for _, row in results.iterrows():
        conf = row.get("Cq Conf")
        if pd.notna(conf) and float(conf) < minimum:
            flags.append(Flag(
                "warn", "cq_confidence", str(row.get("Well Position", "?")),
                f"Cq confidence {float(conf):.2f} below {minimum:.2f}",
            ))
    return flags


def check_replicate_spread(results: pd.DataFrame,
                           max_sd: float = MAX_REPLICATE_SD) -> list[Flag]:
    """Flag sample/target groups whose technical replicates disagree.

    Replicates of the same reaction should land within about half a cycle.
    A large spread usually means a pipetting error or inhibition in one well.
    """
    flags: list[Flag] = []
    cols = [c for c in ("Sample Name", "Target Name") if c in results.columns]
    if not cols or "Ct" not in results.columns:
        return flags

    for key, group in results.groupby(cols, dropna=False):
        ct = pd.to_numeric(group["Ct"], errors="coerce").dropna()
        if len(ct) < 2:
            continue
        sd = float(ct.std(ddof=1))
        if sd > max_sd:
            label = key if isinstance(key, str) else " / ".join(str(k) for k in key)
            flags.append(Flag(
                "fail", "replicate_sd", label,
                f"Ct SD {sd:.2f} cycles across {len(ct)} replicates "
                f"(threshold {max_sd:.2f}); range {ct.min():.2f}-{ct.max():.2f}",
            ))
    return flags


def check_melt_peaks(results: pd.DataFrame,
                     max_spread: float = MAX_TM_SPREAD) -> list[Flag]:
    """Flag runs whose melting temperatures suggest more than one product.

    SYBR Green reports any double-stranded DNA, so a clean reaction should
    give one melt peak at a consistent temperature. A well melting well away
    from the others is usually primer-dimer or a nonspecific product.
    """
    flags: list[Flag] = []
    if "Tm1" not in results.columns:
        return flags

    tm = pd.to_numeric(results["Tm1"], errors="coerce").dropna()
    if len(tm) < 2:
        return flags

    median = float(tm.median())
    for _, row in results.iterrows():
        value = row.get("Tm1")
        if pd.isna(value):
            continue
        if abs(float(value) - median) > max_spread:
            flags.append(Flag(
                "fail", "melt_peak", str(row.get("Well Position", "?")),
                f"Tm {float(value):.2f} C is {abs(float(value) - median):.2f} C "
                f"from the run median ({median:.2f} C); likely a different product",
            ))

    # A second or third melt peak in any well means mixed products outright.
    for extra in ("Tm2", "Tm3"):
        if extra not in results.columns:
            continue
        for _, row in results.iterrows():
            if pd.notna(row.get(extra)):
                flags.append(Flag(
                    "fail", "melt_peak", str(row.get("Well Position", "?")),
                    f"second melt peak at {float(row[extra]):.2f} C",
                ))
    return flags


def check_controls(results: pd.DataFrame,
                   ntc_min_ct: float = NTC_MIN_CT) -> list[Flag]:
    """Check that a no-template control is present and stays clean."""
    flags: list[Flag] = []
    if "Task" not in results.columns:
        return flags

    tasks = results["Task"].astype(str).str.upper()
    ntc = results[tasks.str.contains("NTC", na=False)]

    if ntc.empty:
        flags.append(Flag(
            "warn", "controls", "run",
            "no no-template control found; contamination cannot be ruled out",
        ))
        return flags

    for _, row in ntc.iterrows():
        ct = row.get("Ct")
        if pd.notna(ct) and float(ct) < ntc_min_ct:
            flags.append(Flag(
                "fail", "controls", str(row.get("Well Position", "?")),
                f"NTC amplified at Ct {float(ct):.2f} (expected none before "
                f"{ntc_min_ct:.0f}); likely contamination",
            ))
    return flags


def check_sample_names(results: pd.DataFrame) -> list[Flag]:
    """Flag plates left with the instrument's placeholder names.

    A plate saved as "Sample 1" / "Target 1" cannot be traced back to a
    specimen, so the numbers are unusable even if the chemistry worked.
    """
    flags: list[Flag] = []
    for col, placeholder in (("Sample Name", "sample "), ("Target Name", "target ")):
        if col not in results.columns:
            continue
        values = results[col].astype(str).str.strip().str.lower()
        if values.str.startswith(placeholder).all() and len(values) > 0:
            flags.append(Flag(
                "warn", "annotation", col,
                f"every well still uses the default {col} "
                f"({results[col].iloc[0]!r}); results cannot be traced to a sample",
            ))
    return flags


def run_all(results: pd.DataFrame, **thresholds) -> list[Flag]:
    """Run every check and return the flags, failures first."""
    flags: list[Flag] = []
    flags += check_sample_names(results)
    flags += check_amp_status(results)
    flags += check_cq_confidence(
        results, thresholds.get("min_cq_confidence", MIN_CQ_CONFIDENCE))
    flags += check_replicate_spread(
        results, thresholds.get("max_replicate_sd", MAX_REPLICATE_SD))
    flags += check_melt_peaks(
        results, thresholds.get("max_tm_spread", MAX_TM_SPREAD))
    flags += check_controls(
        results, thresholds.get("ntc_min_ct", NTC_MIN_CT))
    return sorted(flags, key=lambda f: 0 if f.level == "fail" else 1)
