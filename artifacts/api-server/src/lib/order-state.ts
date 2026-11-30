export function isFirstApproval(currentStatus: string, paymentStatus: string | undefined): boolean {
  return paymentStatus === "approved" && currentStatus !== "approved";
}
