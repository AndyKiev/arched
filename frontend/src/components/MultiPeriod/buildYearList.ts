export function buildYearList(startYear: number): number[] {
    const current = new Date().getFullYear();
    const years: number[] = [];
    for (let y = startYear; y <= current; y++) years.push(y);
    return years;
}