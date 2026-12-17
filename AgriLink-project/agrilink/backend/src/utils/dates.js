const DAY_MS = 24 * 60 * 60 * 1000
const istFormat = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' })

// A mandi price "day" is the IST calendar date, stored as midnight UTC of that date
export const istDay = (date = new Date()) => new Date(`${istFormat.format(date)}T00:00:00.000Z`)

export const addDays = (date, n) => new Date(date.getTime() + n * DAY_MS)
