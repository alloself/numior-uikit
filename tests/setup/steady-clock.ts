const system = Date.now;

let latest = 0;

Date.now = (): number => {
  latest = Math.max(latest, system());
  return latest;
};
