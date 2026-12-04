const nextJest = require('next/jest');

// next/jest wires up the SWC-based transform Next.js already uses for the
// app itself, so TypeScript/JSX in .tsx test files parses correctly without
// us hand-configuring babel/ts-jest.
const createJestConfig = nextJest({ dir: './' });

module.exports = createJestConfig({
  testEnvironment: 'jest-environment-jsdom',
});
