import { AppConfiguration } from '../src/config/configuration';
import { databaseOptions } from '../src/database/options';

const options = (database: Partial<AppConfiguration['database']>) =>
  databaseOptions({
    database: {
      host: '127.0.0.1',
      readHosts: [],
      port: 3306,
      database: 'witness',
      username: 'witness',
      password: 'test',
      poolSize: 1,
      ssl: false,
      ...database,
    },
  }).extra as { allowPublicKeyRetrieval: boolean };

describe('database login without TLS', () => {
  it.each([
    ['this machine', {}, true],
    ['this machine with TLS', { ssl: true }, false],
    ['another machine', { host: '10.0.0.5' }, false],
    ['another machine to read from', { readHosts: ['10.0.0.6'] }, false],
  ])('%s', (_name, database, allowed) => {
    expect(options(database).allowPublicKeyRetrieval).toBe(allowed);
  });
});
