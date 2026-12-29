/** Where the cookies of a signed-in person are kept during a test run. Never committed. */
export const stateOf = (person: string): string => `node_modules/.cache/glasswall-people/${person}.json`;
