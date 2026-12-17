"""Read one file from a multipart/form-data request into memory.

Starlette's form parser spools any file over 1 MB to a temporary file on disk. Resumes must never
touch the disk, so this parses the request stream itself, keeps the one file it wants in memory,
and stops reading as soon as the upload is over the size limit.
"""

from dataclasses import dataclass

from python_multipart.exceptions import MultipartParseError
from python_multipart.multipart import MultipartParser, parse_options_header
from starlette.requests import ClientDisconnect, Request

from app.core.errors import BadRequest, PayloadTooLarge

# Room for the multipart boundaries, the part headers and small text fields around the file.
FORM_OVERHEAD_BYTES = 64 * 1024
INCOMPLETE_UPLOAD = "The upload was incomplete. Please try again."


@dataclass(frozen=True)
class InMemoryFile:
    filename: str | None
    content_type: str | None
    data: bytes


class _FileCollector:
    """MultipartParser callbacks that keep the bytes of the first part named `field_name`."""

    def __init__(self, field_name: str, max_bytes: int, too_large_message: str) -> None:
        self.field_name = field_name.encode()
        self.max_bytes = max_bytes
        self.too_large_message = too_large_message
        self.found: InMemoryFile | None = None
        self._header_field = bytearray()
        self._header_value = bytearray()
        self._headers: dict[bytes, bytes] = {}
        self._buffer: bytearray | None = None  # set only while inside the wanted part
        self._filename: str | None = None
        self._content_type: str | None = None

    def callbacks(self) -> dict:
        return {
            "on_part_begin": self.on_part_begin,
            "on_header_field": self.on_header_field,
            "on_header_value": self.on_header_value,
            "on_header_end": self.on_header_end,
            "on_headers_finished": self.on_headers_finished,
            "on_part_data": self.on_part_data,
            "on_part_end": self.on_part_end,
        }

    def on_part_begin(self) -> None:
        self._headers = {}
        self._buffer = None

    def on_header_field(self, data: bytes, start: int, end: int) -> None:
        self._header_field += data[start:end]

    def on_header_value(self, data: bytes, start: int, end: int) -> None:
        self._header_value += data[start:end]

    def on_header_end(self) -> None:
        self._headers[bytes(self._header_field).lower()] = bytes(self._header_value)
        self._header_field.clear()
        self._header_value.clear()

    def on_headers_finished(self) -> None:
        _, options = parse_options_header(self._headers.get(b"content-disposition", b""))
        if self.found is not None or options.get(b"name") != self.field_name:
            return
        self._buffer = bytearray()
        filename = options.get(b"filename")
        self._filename = filename.decode("utf-8", errors="replace") if filename else None
        content_type = self._headers.get(b"content-type")
        self._content_type = content_type.decode("latin-1").strip() if content_type else None

    def on_part_data(self, data: bytes, start: int, end: int) -> None:
        if self._buffer is None:
            return
        self._buffer += data[start:end]
        if len(self._buffer) > self.max_bytes:
            raise PayloadTooLarge(self.too_large_message)

    def on_part_end(self) -> None:
        if self._buffer is not None:
            self.found = InMemoryFile(self._filename, self._content_type, bytes(self._buffer))
        self._buffer = None


async def read_file_field(
    request: Request, field_name: str, *, max_bytes: int, too_large_message: str
) -> InMemoryFile:
    """The file sent in `field_name`, held in memory. 413 past max_bytes, 400 if it is missing."""
    media_type, options = parse_options_header(request.headers.get("content-type"))
    boundary = options.get(b"boundary")
    if media_type != b"multipart/form-data" or not boundary:
        raise BadRequest(f"Send the file as multipart/form-data in a field named '{field_name}'.")

    limit = max_bytes + FORM_OVERHEAD_BYTES
    declared = request.headers.get("content-length", "")
    if declared.isdigit() and int(declared) > limit:
        raise PayloadTooLarge(too_large_message)

    collector = _FileCollector(field_name, max_bytes, too_large_message)
    parser = MultipartParser(boundary, collector.callbacks())
    received = 0
    try:
        async for chunk in request.stream():
            received += len(chunk)
            if received > limit:
                raise PayloadTooLarge(too_large_message)
            parser.write(chunk)
        parser.finalize()
    except (MultipartParseError, ClientDisconnect):
        raise BadRequest(INCOMPLETE_UPLOAD)

    if collector.found is None or not collector.found.data:
        raise BadRequest(f"Choose a file to upload in the '{field_name}' field.")
    return collector.found
