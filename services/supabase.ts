import { createClient } from '@supabase/supabase-js';

// Credentials provided for the project
const supabaseUrl = 'https://syoedzztcfpbuqkklwcp.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InN5b2Vkenp0Y2ZwYnVxa2tsd2NwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTM0NTAwOTAsImV4cCI6MjA2OTAyNjA5MH0.w0bkTDzXoYDshXWDelqzW0NNjr2sFZ7Z8MABC10L4l0';

export const supabase = createClient(supabaseUrl, supabaseKey);