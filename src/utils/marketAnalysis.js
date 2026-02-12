/**
 * Market Analysis Utilities for Egg Market Spatial Price Dispersion
 * and Market Integration Assessment
 * 
 * Statistical measures:
 *  - Mean Price (μ)
 *  - Variance (σ²)
 *  - Standard Deviation (σ)
 *  - Coefficient of Variation (CV = σ/μ × 100)
 *  - Correlation Coefficient (r)  — Pearson
 *  - Linear Regression: P₁ = α + βP₂ + ε
 *  - Inter-market price differences: |P₁ − P₂|
 */

/**
 * Calculate the arithmetic mean of an array of numbers
 * @param {number[]} arr
 * @returns {number}
 */
export function mean(arr) {
    if (!arr || arr.length === 0) return 0;
    return arr.reduce((s, v) => s + v, 0) / arr.length;
}

/**
 * Calculate population variance (σ²)
 * @param {number[]} arr
 * @returns {number}
 */
export function variance(arr) {
    if (!arr || arr.length < 2) return 0;
    const m = mean(arr);
    return arr.reduce((s, v) => s + (v - m) ** 2, 0) / arr.length;
}

/**
 * Calculate population standard deviation (σ)
 * @param {number[]} arr
 * @returns {number}
 */
export function stdDev(arr) {
    return Math.sqrt(variance(arr));
}

/**
 * Coefficient of Variation  CV = (σ / μ) × 100
 * @param {number[]} arr
 * @returns {number}
 */
export function coefficientOfVariation(arr) {
    const m = mean(arr);
    if (m === 0) return 0;
    return (stdDev(arr) / m) * 100;
}

/**
 * Pearson Correlation Coefficient (r) between two equal-length arrays
 *          Σ(xᵢ−x̄)(yᵢ−ȳ)
 *  r = ─────────────────────────
 *       √(Σ(xᵢ−x̄)²) · √(Σ(yᵢ−ȳ)²)
 *
 * @param {number[]} x
 * @param {number[]} y
 * @returns {number}
 */
export function correlationCoefficient(x, y) {
    const n = Math.min(x.length, y.length);
    if (n < 2) return 0;
    const mx = mean(x.slice(0, n));
    const my = mean(y.slice(0, n));

    let num = 0, denX = 0, denY = 0;
    for (let i = 0; i < n; i++) {
        const dx = x[i] - mx;
        const dy = y[i] - my;
        num += dx * dy;
        denX += dx * dx;
        denY += dy * dy;
    }
    const den = Math.sqrt(denX) * Math.sqrt(denY);
    return den === 0 ? 0 : num / den;
}

/**
 * Simple Linear Regression  P₁ = α + β·P₂ + ε
 *  - β  = Σ(x-x̄)(y-ȳ) / Σ(x-x̄)²
 *  - α  = ȳ − β·x̄
 *  - R² = 1 − SSres / SStot
 *
 * @param {number[]} xArr  (independent – e.g. producer state prices)
 * @param {number[]} yArr  (dependent   – e.g. consumer state prices)
 * @returns {{ alpha: number, beta: number, rSquared: number, residuals: number[] }}
 */
export function linearRegressionPair(xArr, yArr) {
    const n = Math.min(xArr.length, yArr.length);
    if (n < 2) return { alpha: 0, beta: 0, rSquared: 0, residuals: [] };

    const mx = mean(xArr.slice(0, n));
    const my = mean(yArr.slice(0, n));

    let ssXY = 0, ssXX = 0;
    for (let i = 0; i < n; i++) {
        ssXY += (xArr[i] - mx) * (yArr[i] - my);
        ssXX += (xArr[i] - mx) ** 2;
    }
    const beta = ssXX === 0 ? 0 : ssXY / ssXX;
    const alpha = my - beta * mx;

    // R²
    const residuals = [];
    let ssRes = 0, ssTot = 0;
    for (let i = 0; i < n; i++) {
        const pred = alpha + beta * xArr[i];
        const res = yArr[i] - pred;
        residuals.push(res);
        ssRes += res * res;
        ssTot += (yArr[i] - my) ** 2;
    }
    const rSquared = ssTot === 0 ? 0 : 1 - ssRes / ssTot;

    return { alpha, beta, rSquared, residuals };
}

/**
 * Compute inter-market price differences |P₁ − P₂| for matching days
 * @param {number[]} prices1
 * @param {number[]} prices2
 * @returns {number[]}
 */
export function priceDispersion(prices1, prices2) {
    const n = Math.min(prices1.length, prices2.length);
    const diffs = [];
    for (let i = 0; i < n; i++) {
        diffs.push(Math.abs(prices1[i] - prices2[i]));
    }
    return diffs;
}

/**
 * Full market analysis between two states
 * Returns a comprehensive report object
 * @param {{ label: string, prices: number[], dates: string[] }} state1  (producer)
 * @param {{ label: string, prices: number[], dates: string[] }} state2  (consumer)
 * @returns {object}
 */
export function fullMarketAnalysis(state1, state2) {
    const p1 = state1.prices;
    const p2 = state2.prices;
    const n = Math.min(p1.length, p2.length);

    // Individual statistics
    const stats1 = {
        label: state1.label,
        mean: mean(p1),
        variance: variance(p1),
        stdDev: stdDev(p1),
        cv: coefficientOfVariation(p1),
        n: p1.length,
    };

    const stats2 = {
        label: state2.label,
        mean: mean(p2),
        variance: variance(p2),
        stdDev: stdDev(p2),
        cv: coefficientOfVariation(p2),
        n: p2.length,
    };

    // Spatial price dispersion
    const dispersion = priceDispersion(p1.slice(0, n), p2.slice(0, n));
    const dispersionStats = {
        values: dispersion,
        mean: mean(dispersion),
        variance: variance(dispersion),
        stdDev: stdDev(dispersion),
        cv: coefficientOfVariation(dispersion),
        max: Math.max(...dispersion),
        min: Math.min(...dispersion),
    };

    // Market integration
    const r = correlationCoefficient(p1.slice(0, n), p2.slice(0, n));
    const regression = linearRegressionPair(p1.slice(0, n), p2.slice(0, n));

    // Interpretation
    let integrationLevel = 'Low';
    let integrationColor = '#F44336';
    if (Math.abs(r) >= 0.8) {
        integrationLevel = 'Strong';
        integrationColor = '#4CAF50';
    } else if (Math.abs(r) >= 0.5) {
        integrationLevel = 'Moderate';
        integrationColor = '#FF9800';
    }

    return {
        state1Stats: stats1,
        state2Stats: stats2,
        dispersion: dispersionStats,
        correlation: r,
        regression: {
            alpha: regression.alpha,
            beta: regression.beta,
            rSquared: regression.rSquared,
            equation: `P₂ = ${regression.alpha.toFixed(3)} + ${regression.beta.toFixed(3)} × P₁`,
        },
        integration: {
            level: integrationLevel,
            color: integrationColor,
            description: Math.abs(r) >= 0.8
                ? 'Strong market integration – price changes in one state are closely transmitted to the other.'
                : Math.abs(r) >= 0.5
                    ? 'Moderate integration – some price co-movement, but transmission is imperfect.'
                    : 'Weak integration – markets appear segmented with limited price transmission.',
        },
        dates: state1.dates.slice(0, n),
        n,
    };
}

/**
 * Pre-defined state categories for Indian egg markets
 * Production centers (PC) and Consumption centers (CC)
 */
export const STATE_CATEGORIES = {
    producers: [
        { id: 'namakkal', label: 'Namakkal (TN)', type: 'PC', description: 'Largest egg production hub' },
        { id: 'barwala', label: 'Barwala (HR)', type: 'PC', description: 'Major northern producer' },
        { id: 'chittoor', label: 'Chittoor (AP)', type: 'PC', description: 'Andhra Pradesh production center' },
        { id: 'hospet', label: 'Hospet (KA)', type: 'PC', description: 'Karnataka production center' },
        { id: 'hyderabad', label: 'Hyderabad (TS)', type: 'PC', description: 'Telangana production center' },
        { id: 'e_godavari', label: 'E.Godavari (AP)', type: 'PC', description: 'East Godavari production belt' },
        { id: 'ajmer', label: 'Ajmer (RJ)', type: 'PC', description: 'Rajasthan production center' },
    ],
    consumers: [
        { id: 'delhi', label: 'Delhi (CC)', type: 'CC', description: 'Largest consumption market' },
        { id: 'mumbai', label: 'Mumbai (CC)', type: 'CC', description: 'Major western consumption center' },
        { id: 'chennai', label: 'Chennai (CC)', type: 'CC', description: 'Southern consumption hub' },
        { id: 'kolkata', label: 'Kolkata (CC)', type: 'CC', description: 'Eastern India consumption center' },
        { id: 'bengaluru', label: 'Bengaluru (CC)', type: 'CC', description: 'IT hub consumption center' },
        { id: 'pune', label: 'Pune (CC)', type: 'CC', description: 'Western consumption market' },
        { id: 'ludhiana', label: 'Ludhiana (PB)', type: 'CC', description: 'Punjab consumption center' },
    ],
};

/**
 * Map state IDs to the city name as it appears in NECC data
 */
export const STATE_TO_CITY = {
    namakkal: 'Namakkal',
    barwala: 'Barwala',
    chittoor: 'Chittoor',
    hospet: 'Hospet',
    hyderabad: 'Hyderabad',
    e_godavari: 'E.Godavari',
    ajmer: 'Ajmer',
    delhi: 'Delhi',
    mumbai: 'Mumbai',
    chennai: 'Chennai',
    kolkata: 'Kolkata',
    bengaluru: 'Bengaluru',
    pune: 'Pune',
    ludhiana: 'Ludhiana',
};
