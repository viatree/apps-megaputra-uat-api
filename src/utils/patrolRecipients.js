'use strict';

const MAP = {
  20: ['hrd@megaputra.com'],                    
  22: ['it@megaputra.com'],                      
  9:  ['planning@megaputra.com'],                
  8:  ['produksi@megaputra.com'],                
  17: ['megaputramaintenance@gmail.com'],        
  19: ['quality@megaputra.com'],                 
};

function getRecipientsForDivisionId(divisionId) {
  if (divisionId == null) return [];
  const list = MAP[String(divisionId)] || [];
  return Array.from(new Set(list.map(e => String(e || '').trim().toLowerCase()).filter(Boolean)));
}

module.exports = { getRecipientsForDivisionId };
