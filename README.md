# PayLink — Phase 2

PayLink is a bill payment and digital wallet system. The local demo includes an admin dashboard, a Node.js API, SQL Server 2022 and a mock biller.

## Run in two commands

Download **PayLink.tar.gz** and open a terminal in the folder containing the archive. Use a folder that does not already contain a `PayLink` directory.

You need `tar`, a running Docker Engine with Linux containers and Docker Compose v2.20 or newer. Docker Desktop includes Compose. Use an x86-64 machine with port `5000` free and internet access for the first build.

```sh
tar -xzf PayLink.tar.gz
docker compose -f PayLink/compose.yaml up --build --wait
```

When the second command finishes successfully, open the **[PayLink dashboard](http://localhost:5000/)**. The first startup can take a few minutes while Docker downloads SQL Server and PayLink prepares the database.

**Already have the source folder?** Open a terminal beside the root [compose.yaml](compose.yaml) and run `docker compose up --build --wait`. Skip extraction.

Docker installs the dependencies. The [local setup script](src/database/setup-local.js) creates the PayLink database, applies the schema changes in order and loads sample data through Knex. You do not need a local Node.js installation, a separate SQL Server installation or an `.env` file.

## Check that it works

| Open in your browser | Expected result |
| --- | --- |
| [Dashboard](http://localhost:5000/) | The admin interface opens. |
| [API health](http://localhost:5000/health) | The API returns `{"message":"PayLink is running","status":"OK"}`. |
| [Biller catalogue](http://localhost:5000/api/billers) | The first run lists ElectroCo, AquaCo, TopUpNet and NetCo under `data`. This checks database access too. |

The sample data includes two EGP 1,000 wallet credits and a single EGP 100 debit for Saif's electricity payment. The debit includes a fee of EGP 2.50. The four catalogue entries are sample records. The mock server in this checkout simulates ElectroCo.

## Stop and restart

From the folder containing the archive, run `docker compose -f PayLink/compose.yaml down` to stop the containers. Docker keeps the database in a named volume. Run `docker compose -f PayLink/compose.yaml up --wait` to start again. Knex skips migrations that have already run, including the sample data migration.

If you opened the terminal inside the project folder, omit `-f PayLink/compose.yaml` from the maintenance commands.

## Troubleshooting

- **Cannot connect to Docker** — Start Docker Desktop or the Docker daemon and wait for it to finish starting.
- **Port 5000 is in use** — Stop the application using that port, then retry the second command.
- **A service fails to start** — Run `docker compose -f PayLink/compose.yaml logs --tail=100 database paylink` to check SQL Server startup and migration errors. Use the root Compose file for this demo. The Compose file inside `src` uses a different setup.
- **Duplicate payment key or phone number** — The [seed migration](src/migrations/seed_paylink.js) already inserts the sample records. Do not run the standalone seed SQL on the same database.

## Local use

The root Compose file uses SQL Server Developer Edition and accepts its license terms. It uses a development password, keeps SQL Server inside the Docker network and publishes the dashboard and API only on the local machine. Use this configuration for development and demonstrations only.
