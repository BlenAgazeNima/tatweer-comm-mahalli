from getpass import getpass
from supabase import create_client

from app.config import SUPABASE_URL, SUPABASE_KEY


client = create_client(
    SUPABASE_URL,
    SUPABASE_KEY
)

email = input("Enter test email: ")
password = getpass("Enter test password: ")

response = client.auth.sign_in_with_password({
    "email": email,
    "password": password
})

print("\nAccess token:\n")
print(response.session.access_token)