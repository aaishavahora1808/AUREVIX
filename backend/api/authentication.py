
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework.exceptions import AuthenticationFailed

from .models import User


class CustomJWTAuthentication(JWTAuthentication):

    def get_user(self, validated_token):

        user_id = validated_token.get('UserID')

        if not user_id:
            raise AuthenticationFailed('Token does not contain UserID.')

        try:
            user = User.objects.get(UserID=user_id)

        except User.DoesNotExist:
            raise AuthenticationFailed('User not found.')

        return user
