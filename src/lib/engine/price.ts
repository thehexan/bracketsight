/** Reads "45", "45.50", "45,50" or "$45". Anything else, a minus included, is not a price. */
export const price = (s: string) => {
  const m = /^[^\d\-\u2212\u2013]{0,3}\s*(\d{1,6}(?:[.,]\d{1,2})?)\s*[^\d\-\u2212\u2013]{0,3}$/.exec(s.trim());
  return m ? Number(m[1]!.replace(',', '.')) : null;
};
