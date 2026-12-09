/**
 * Nigeria's six geopolitical zones, as `applications.GeopoliticalZone` names
 * them. Proper names, so title case.
 */
export const ZONES = [
  { value: "NORTH_CENTRAL", label: "North Central" },
  { value: "NORTH_EAST", label: "North East" },
  { value: "NORTH_WEST", label: "North West" },
  { value: "SOUTH_EAST", label: "South East" },
  { value: "SOUTH_SOUTH", label: "South South" },
  { value: "SOUTH_WEST", label: "South West" },
];

export const zoneLabel = (zone: string) => ZONES.find((z) => z.value === zone)?.label ?? zone;
