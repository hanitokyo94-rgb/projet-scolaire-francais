'use strict';

let repos = null;
let initPromise = null;

/**
 * Dynamically imports and initializes the ES Module repository registry.
 * Returns a promise that resolves to the repos instance.
 */
function initDb() {
  if (!initPromise) {
    initPromise = import('../../shared/repos/registry.js')
      .then((module) => {
        repos = module.repos;
        return repos;
      })
      .catch((err) => {
        console.error('[DB] Failed to load database registry:', err);
        throw err;
      });
  }
  return initPromise;
}

/**
 * Returns the resolved repos instance.
 * Throws an error if initDb() has not completed.
 */
function getRepos() {
  if (!repos) {
    throw new Error('[DB] Database registry not initialized. Call initDb() first.');
  }
  return repos;
}

module.exports = {
  initDb,
  getRepos,
};
