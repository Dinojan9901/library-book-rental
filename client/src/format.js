export const CATEGORIES = ['Fiction', 'Non-Fiction', 'Academic', 'Comics'];
export const FORMATS = ['Hardcover', 'Paperback', 'E-Book'];

export function formatFee(rupees) {
  return `LKR ${rupees.toLocaleString('en-US')}`;
}

export function formatDate(value) {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Colombo',
  }).format(new Date(value));
}
