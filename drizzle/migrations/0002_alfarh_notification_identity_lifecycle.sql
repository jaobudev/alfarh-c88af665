ALTER TABLE public.notifications DROP CONSTRAINT notifications_recipient_id_fkey;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_recipient_id_fkey FOREIGN KEY(recipient_id) REFERENCES public.profiles(id) ON DELETE CASCADE;
