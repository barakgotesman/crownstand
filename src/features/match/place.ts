/**
 * The ordinal ending for a place, in English: 1 gives "st", 2 "nd", 3 "rd", 11 to 13 "th".
 * @param place - Place from 1 up.
 * @returns The two-letter ending.
 */
export function ordinalSuffix(place: number): string {
  const lastTwo = place % 100
  if (lastTwo >= 11 && lastTwo <= 13) return 'th'
  switch (place % 10) {
    case 1:
      return 'st'
    case 2:
      return 'nd'
    case 3:
      return 'rd'
    default:
      return 'th'
  }
}
