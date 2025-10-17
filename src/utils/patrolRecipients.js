'use strict';

const MAP = {
  20: ['hrd@megaputra.com'],
  22: ['it@megaputra.com'],
  9:  ['planning@megaputra.com'],
  8:  ['produksi@megaputra.com'],
  17: ['megaputramaintenance@gmail.com'],
  19: ['quality@megaputra.com'],
};

const EXTRA = {
  17: ['produksi@megaputra.com'], 
};

function getRecipientsForDivisionId(divisionId) {
  const id = Number(divisionId);
  if (!Number.isFinite(id)) return [];

  const base = MAP[id] || [];
  const extra = EXTRA[id] || [];

  return Array.from(new Set(
    [...base, ...extra]
      .map(e => String(e || '').trim().toLowerCase())
      .filter(Boolean)
  ));
}

module.exports = { getRecipientsForDivisionId };
