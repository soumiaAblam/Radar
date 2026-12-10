-- El nombre visible no modifica el nombre real de la carpeta en Google Drive.
alter table public.drive_sources add column if not exists display_name text;
alter table public.editorial_content add column if not exists drive_root_folder_id text;

-- Solo asociar datos antiguos cuando la ruta identifica una única carpeta raíz.
update public.editorial_content c
set drive_root_folder_id = s.folder_id
from public.drive_sources s
where c.account_id = s.account_id and c.drive_root_folder_id is null
  and (c.drive_folder_path = s.folder_name or left(c.drive_folder_path, length(s.folder_name) + 3) = s.folder_name || ' / ')
  and 1 = (select count(*) from public.drive_sources candidate
    where candidate.account_id = c.account_id
      and (c.drive_folder_path = candidate.folder_name or left(c.drive_folder_path, length(candidate.folder_name) + 3) = candidate.folder_name || ' / '));
