import pytest
from client import CHINO, DRESS, PASSWORD, SHIRT, SKIRT, TEE, Client, TestServer
from PIL import Image

from lookbook import edit


@pytest.fixture(scope="session")
def server():
    """A web server shared by all tests. It serves whichever closet is current."""
    running = TestServer()
    yield running
    running.stop()


@pytest.fixture
def small_closet(tmp_path):
    """A closet with five garments. The tee has a cutout."""
    folder = edit.create(tmp_path / "closet")
    edit.add([TEE, SHIRT, CHINO, SKIRT, DRESS])
    (folder / "cutouts").mkdir(exist_ok=True)
    Image.new("RGBA", (200, 260), (30, 50, 90, 255)).save(folder / "cutouts" / "tee-navy.webp")
    return folder


@pytest.fixture
def client(server, small_closet):
    """A client for a server without a password."""
    server.reset(None)
    return Client(server.port)


@pytest.fixture
def open_client(server, small_closet):
    """A client for a server that other devices can use without a login."""
    server.reset(None, open_access=True, extra_hosts={"closet.example.com"})
    return Client(server.port)


@pytest.fixture
def locked(server, small_closet):
    """A logged-out client for a server with a password."""
    server.reset(PASSWORD)
    return Client(server.port)
