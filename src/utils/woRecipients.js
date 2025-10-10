const MAP = {
  22: ['it@megaputra.com'],   
  21: ['it@megaputra.com'],  
  17: ['it@megaputra.com'],  
};
function getRecipientsForDivision(divisionId) {
  return MAP[String(divisionId)] || [];
}
module.exports = { getRecipientsForDivision };
