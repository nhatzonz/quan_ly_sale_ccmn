/** Đếm khoản tiền gồm phòng và thưởng ngoài, ví dụ "5 phòng + 1 thưởng ngoài" */
export function countLabel(dealCount: number, bonusCount: number): string {
  if (bonusCount === 0) return `${dealCount} phòng`
  const bonus = `${bonusCount} thưởng ngoài`
  return dealCount === 0 ? bonus : `${dealCount} phòng + ${bonus}`
}
