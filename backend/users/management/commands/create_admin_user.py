from django.core.management.base import BaseCommand
from django.contrib.auth import get_user_model


class Command(BaseCommand):
    help = "Create or update an admin user for dashboard access"

    def add_arguments(self, parser):
        parser.add_argument("--email", required=True, help="Admin email")
        parser.add_argument("--username", required=False, help="Admin username")
        parser.add_argument("--password", required=True, help="Admin password")

    def handle(self, *args, **options):
        email = options["email"].strip().lower()
        username = (options.get("username") or email.split("@")[0]).strip()
        password = options["password"]

        User = get_user_model()
        user, created = User.objects.get_or_create(
            email=email,
            defaults={
                "username": username,
                "is_staff": True,
                "is_superuser": True,
                "is_verified": True,
            },
        )

        user.username = username
        user.is_staff = True
        user.is_superuser = True
        user.is_verified = True
        user.set_password(password)
        user.save()

        if created:
            self.stdout.write(self.style.SUCCESS(f"Created admin user: {email}"))
        else:
            self.stdout.write(self.style.SUCCESS(f"Updated admin user: {email}"))
