/** Bowling scoring — standard strike/spare rules for N frames (last frame: up to 3 balls). Pure, unit-tested. */
export function frameScores(rs, FRAMES = 10) {
  const out = []; let i = 0; let total = 0;
  for (let f = 0; f < FRAMES; f++) {
    if (i >= rs.length) break;
    const last = f === FRAMES - 1;
    if (rs[i] === 10 && !last) { if (rs[i + 2] == null) break; total += 10 + rs[i + 1] + rs[i + 2]; out.push(total); i += 1; continue; }
    if (rs[i + 1] == null) break;
    if (!last && rs[i] + rs[i + 1] === 10) { if (rs[i + 2] == null) break; total += 10 + rs[i + 2]; out.push(total); i += 2; continue; }
    if (last) {
      if (rs[i] === 10 || rs[i] + rs[i + 1] >= 10) { if (rs[i + 2] == null) break; total += rs[i] + rs[i + 1] + rs[i + 2]; } else total += rs[i] + rs[i + 1];
      out.push(total); i += 3; continue;
    }
    total += rs[i] + rs[i + 1]; out.push(total); i += 2;
  }
  return out;
}
