from asgiref.sync import async_to_sync
from django.test import SimpleTestCase

from .consumers import ChatConsumer


class TestChatConsumerDisconnect(SimpleTestCase):
	def test_disconnect_without_group_name_does_not_crash(self):
		consumer = ChatConsumer()
		async_to_sync(consumer.disconnect)(1000)
