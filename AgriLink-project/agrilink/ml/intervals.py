"""Signed-residual split-conformal price bounds."""
from math import ceil, floor

import numpy as np


def residual_quantiles(errors):
    """Return outward finite-sample order statistics for the 10% and 90% tails."""
    ordered = np.sort(errors)
    n = len(ordered)
    if n < 9:
        raise ValueError("At least nine real validation targets are required per crop and horizon")
    lower_rank = (n + 1) // 10
    upper_rank = (9 * (n + 1) + 9) // 10
    return [float(ordered[lower_rank - 1]), float(ordered[upper_rank - 1])]


def price_bounds(point, anchor, offsets):
    lower, upper = offsets
    return max(1, floor(point + anchor * lower)), max(1, ceil(point + anchor * upper))
