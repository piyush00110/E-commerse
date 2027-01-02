-- Super Admin Seed Script
-- Run this AFTER the super-admin user has signed up through the frontend
-- Default super-admin account: piyush233@gamil.com / Piyush@2026
-- This will update their role to 'super_admin' in the public.users table

-- Step 1: Find the user's ID from auth.users
-- SELECT id, email FROM auth.users WHERE email = 'piyush233@gamil.com';

-- Step 2: Update the role in public.users to 'super_admin'
-- Replace 'USER_UUID_HERE' with the actual UUID from Step 1
UPDATE public.users
SET role = 'super_admin',
    status = 'active',
    email_verified_at = NOW(),
    updated_at = NOW()
WHERE id = 'USER_UUID_HERE';

-- Alternative: If you know the email and want to update by email (requires joining with auth.users)
-- UPDATE public.users
-- SET role = 'super_admin',
--     status = 'active',
--     email_verified_at = NOW(),
--     updated_at = NOW()
-- WHERE id IN (SELECT id FROM auth.users WHERE email = 'piyush233@gamil.com');

-- Verify the update
-- SELECT id, email, role, status, email_verified_at FROM public.users WHERE email = 'piyush233@gamil.com';