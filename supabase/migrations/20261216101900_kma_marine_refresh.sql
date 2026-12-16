-- Fetch then promote completed KMA observations at the next run.
select cron.schedule('badangttae-kma-marine-v1','7,22,37,52 * * * *','select marine_jobs.tick();');
