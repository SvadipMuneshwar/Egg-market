/**
 * Risk Analysis Utilities for Egg Market
 *
 * Price Stability:   Mean (μ), Variance (σ²), StdDev (σ), CV
 * Shock Detection:   Percentage-Change Method  &  Z-Score Method
 * Risk Indices:      Volatility-Based Risk  &  Downside Risk Index
 */

// ─── helpers ────────────────────────────────────────────────────────
export const mean = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0);
export const variance = (a) => {
    if (a.length < 2) return 0;
    const m = mean(a);
    return a.reduce((s, v) => s + (v - m) ** 2, 0) / a.length;
};
export const stdDev = (a) => Math.sqrt(variance(a));
export const cv = (a) => { const m = mean(a); return m ? (stdDev(a) / m) * 100 : 0; };

// ─── stability classification ───────────────────────────────────────
/**
 * Classify price stability based on CV thresholds
 * @param {number} cvValue  CV in %
 * @returns {{ level: string, color: string, icon: string }}
 */
export function classifyStability(cvValue) {
    if (cvValue <= 5) return { level: 'Very Stable', color: '#00E676', icon: '🟢' };
    if (cvValue <= 10) return { level: 'Stable', color: '#66BB6A', icon: '🟡' };
    if (cvValue <= 15) return { level: 'Moderately Stable', color: '#FFA726', icon: '🟠' };
    if (cvValue <= 25) return { level: 'Unstable', color: '#EF5350', icon: '🔴' };
    return { level: 'Highly Volatile', color: '#D50000', icon: '⛔' };
}

// ─── Percentage-Change Shock Detection ──────────────────────────────
/**
 * %ΔP = (Pt − Pt-1) / Pt-1 × 100
 * A shock occurs when |%ΔP| > threshold
 *
 * @param {number[]} prices
 * @param {number}   threshold  e.g. 10 for ±10 %
 * @returns {{ index, date, price, prevPrice, pctChange, isShock, direction }[]}
 */
export function percentageChangeShocks(prices, dates, threshold = 10) {
    const results = [];
    for (let t = 1; t < prices.length; t++) {
        const prev = prices[t - 1];
        const curr = prices[t];
        const pctChange = prev !== 0 ? ((curr - prev) / prev) * 100 : 0;
        const isShock = Math.abs(pctChange) >= threshold;
        results.push({
            index: t,
            date: dates?.[t] || `Day ${t}`,
            price: curr,
            prevPrice: prev,
            pctChange,
            isShock,
            direction: pctChange > 0 ? 'spike' : pctChange < 0 ? 'drop' : 'flat',
        });
    }
    return results;
}

// ─── Z-Score Shock Detection ────────────────────────────────────────
/**
 * Zt = (Pt − μ) / σ
 * |Z| > 2: moderate shock,  |Z| > 3: severe shock
 *
 * @param {number[]} prices
 * @returns {{ index, date, price, zScore, severity }[]}
 */
export function zScoreShocks(prices, dates) {
    const mu = mean(prices);
    const sigma = stdDev(prices);
    if (sigma === 0) return prices.map((p, i) => ({
        index: i, date: dates?.[i] ?? `Day ${i}`, price: p, zScore: 0, severity: 'normal',
    }));

    return prices.map((p, i) => {
        const z = (p - mu) / sigma;
        let severity = 'normal';
        if (Math.abs(z) > 3) severity = 'severe';
        else if (Math.abs(z) > 2) severity = 'moderate';
        return { index: i, date: dates?.[i] ?? `Day ${i}`, price: p, zScore: z, severity };
    });
}

// ─── Volatility-Based Risk Index ────────────────────────────────────
/**
 * Risk = σ / μ   (same as CV / 100)
 * Normalised to 0-100 scale with benchmarks
 *
 * @param {number[]} prices
 * @returns {{ rawRisk, normalisedRisk, level, color }}
 */
export function volatilityRiskIndex(prices) {
    const mu = mean(prices);
    const sigma = stdDev(prices);
    const raw = mu !== 0 ? sigma / mu : 0;
    const normalised = Math.min(raw * 100, 100); // cap at 100
    let level = 'Low', color = '#4CAF50';
    if (normalised > 20) { level = 'Extreme'; color = '#D50000'; }
    else if (normalised > 15) { level = 'High'; color = '#F44336'; }
    else if (normalised > 10) { level = 'Medium'; color = '#FF9800'; }
    else if (normalised > 5) { level = 'Low-Med'; color = '#FFC107'; }
    return { rawRisk: raw, normalisedRisk: normalised, level, color };
}

// ─── Downside Risk Index ────────────────────────────────────────────
/**
 * Considers only negative deviations below the mean.
 *      DD = √(Σ min(Pt−μ, 0)² / n)
 *      DownsideRisk = DD / μ × 100
 *
 * @param {number[]} prices
 * @returns {{ downsideDev, downsideRisk, level, color }}
 */
export function downsideRiskIndex(prices) {
    const mu = mean(prices);
    const n = prices.length;
    if (n === 0) return { downsideDev: 0, downsideRisk: 0, level: 'N/A', color: '#999' };

    const sumSq = prices.reduce((s, p) => {
        const diff = p - mu;
        return diff < 0 ? s + diff * diff : s;
    }, 0);
    const dd = Math.sqrt(sumSq / n);
    const risk = mu !== 0 ? (dd / mu) * 100 : 0;

    let level = 'Low', color = '#4CAF50';
    if (risk > 15) { level = 'Critical'; color = '#D50000'; }
    else if (risk > 10) { level = 'High'; color = '#F44336'; }
    else if (risk > 5) { level = 'Medium'; color = '#FF9800'; }
    return { downsideDev: dd, downsideRisk: risk, level, color };
}

// ─── Rolling volatility (windowed CV) ───────────────────────────────
/**
 * @param {number[]} prices
 * @param {number}   window
 * @returns {{ date, cv }[]}
 */
export function rollingCV(prices, dates, window = 14) {
    const result = [];
    for (let i = window - 1; i < prices.length; i++) {
        const slice = prices.slice(i - window + 1, i + 1);
        result.push({ date: dates?.[i] ?? `Day ${i}`, cv: cv(slice) });
    }
    return result;
}

// ─── Full risk report ───────────────────────────────────────────────
/**
 * @param {{ label, prices, dates }} state1  (producer)
 * @param {{ label, prices, dates }} state2  (consumer)
 * @param {number} shockThreshold  e.g. 10
 * @returns {object}
 */
export function fullRiskAnalysis(state1, state2, shockThreshold = 10) {
    const buildReport = (s) => {
        const mu = mean(s.prices);
        const sigma = stdDev(s.prices);
        const v = variance(s.prices);
        const cvVal = cv(s.prices);
        const stability = classifyStability(cvVal);
        const pctShocks = percentageChangeShocks(s.prices, s.dates, shockThreshold);
        const zShocks = zScoreShocks(s.prices, s.dates);
        const volRisk = volatilityRiskIndex(s.prices);
        const dsRisk = downsideRiskIndex(s.prices);
        const rolling = rollingCV(s.prices, s.dates, 14);

        const shockCountPct = pctShocks.filter(x => x.isShock).length;
        const moderateZ = zShocks.filter(x => x.severity === 'moderate').length;
        const severeZ = zShocks.filter(x => x.severity === 'severe').length;

        return {
            label: s.label,
            n: s.prices.length,
            mean: mu,
            variance: v,
            stdDev: sigma,
            cv: cvVal,
            stability,
            pctShocks,
            zShocks,
            shockSummary: { pctShockCount: shockCountPct, moderateZ, severeZ, total: shockCountPct + moderateZ + severeZ },
            volRisk,
            dsRisk,
            rollingCV: rolling,
        };
    };

    return {
        state1: buildReport(state1),
        state2: buildReport(state2),
        threshold: shockThreshold,
    };
}
