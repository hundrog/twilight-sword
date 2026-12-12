export class TwilightSwordCombat extends Combat {
  /** @override */
  _sortCombatants(a, b) {
    const ia = Number.isFinite(a.initiative) ? a.initiative : Infinity;
    const ib = Number.isFinite(b.initiative) ? b.initiative : Infinity;

    // Lower initiative acts first.
    if (ia !== ib) return ia - ib;

    // Tie PC vs NPC/monster: PC (champion) wins.
    const aIsPC = a.actor?.type === 'champion';
    const bIsPC = b.actor?.type === 'champion';
    if (aIsPC !== bIsPC) return aIsPC ? -1 : 1;

    // Tie PC vs PC or NPC vs NPC: keep a stable order for manual resolution by the GM.
    return (a.name || '').localeCompare(b.name || '') || a.id.localeCompare(b.id);
  }
}
