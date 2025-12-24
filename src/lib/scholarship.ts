interface ScholarshipRule {
  minEligibility: number;
  maxEligibility: number;
  scholarshipPercentage: number;
}

const scholarshipRules: ScholarshipRule[] = [
  // >95% → 90% Scholarship
  { minEligibility: 95.01, maxEligibility: 100, scholarshipPercentage: 90 },
  
  // 90-95% → 80% Scholarship (inclusive: 90 to 95)
  { minEligibility: 90, maxEligibility: 95, scholarshipPercentage: 80 },
  
  // 80-90% → 50% Scholarship (80 to 89.99, as 90 is covered above)
  { minEligibility: 80, maxEligibility: 89.99, scholarshipPercentage: 50 },
  
  // 70-80% → 30% Scholarship (70 to 79.99, as 80 is covered above)
  { minEligibility: 70, maxEligibility: 79.99, scholarshipPercentage: 30 },
  
  // <70% → 0% Scholarship
  { minEligibility: 0, maxEligibility: 69.99, scholarshipPercentage: 0 },
];

/**
 * Gets the scholarship percentage for a given QET percentage
 * Based on official scholarship criteria:
 * - >95% → 90% Scholarship
 * - 90-95% → 80% Scholarship
 * - 80-90% → 50% Scholarship
 * - 70-80% → 30% Scholarship
 * - <70% → 0% Scholarship
 * 
 * IMPORTANT: This percentage is applied on REMAINING AMOUNT (Total Amount - Registration Fee),
 * NOT on the Total Amount. The actual discount calculation happens in page.tsx where
 * remaining amount is calculated first, then scholarship is applied on that amount.
 * 
 * @param qetPercentage - The QET percentage score (0-100)
 * @returns The scholarship percentage (0-90) to be applied on remaining amount
 * 
 * @example
 * ```typescript
 * getScholarshipPercentage(96) // Returns 90 (for >95%)
 * getScholarshipPercentage(92) // Returns 80 (for 90-95%)
 * getScholarshipPercentage(85) // Returns 50 (for 80-90%)
 * getScholarshipPercentage(75) // Returns 30 (for 70-80%)
 * getScholarshipPercentage(65) // Returns 0 (for <70%)
 * 
 * // Usage in page.tsx:
 * // const remainingAmount = calculateRemainingAmount(course); // Total - Registration Fee
 * // const scholarshipPercent = getScholarshipPercentage(qetPercentage);
 * // const discount = (remainingAmount * scholarshipPercent) / 100;
 * ```
 */
export function getScholarshipPercentage(qetPercentage: number): number {
  // Sort rules by minEligibility descending to check highest ranges first
  // This ensures that >95% is checked before 90-95%, etc.
  const sortedRules = [...scholarshipRules].sort(
    (a, b) => b.minEligibility - a.minEligibility
  );

  // Find the first matching rule (highest range first)
  const matchingRule = sortedRules.find(
    (rule) => qetPercentage >= rule.minEligibility && 
              qetPercentage <= rule.maxEligibility
  );

  const scholarshipPercent = matchingRule?.scholarshipPercentage || 0;
  
  // Log for debugging (can be removed in production)
  if (process.env.NODE_ENV === 'development') {
    console.log(`📊 [Scholarship] QET: ${qetPercentage}% → Scholarship: ${scholarshipPercent}%`);
    if (matchingRule) {
      console.log(`   - Matched Range: ${matchingRule.minEligibility}% - ${matchingRule.maxEligibility}%`);
    } else {
      console.log(`   - No matching rule found (defaulting to 0%)`);
    }
  }

  return scholarshipPercent;
}
