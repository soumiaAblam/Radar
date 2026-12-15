-- Activación explícita tras desplegar la función y configurar ambos secretos en Vault.
select cron.schedule('radar-instagram-publish','* * * * *',$job$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name='radar_project_url') || '/functions/v1/instagram-publish',
    headers := jsonb_build_object('Content-Type','application/json','x-publication-secret',
      (select decrypted_secret from vault.decrypted_secrets where name='radar_publish_secret')),
    body := '{}'::jsonb, timeout_milliseconds := 120000
  );
$job$);
