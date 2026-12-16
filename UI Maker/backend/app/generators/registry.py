from collections.abc import Callable

from app.generators.flet_gen import generate_flet
from app.generators.flutter_gen import generate_flutter
from app.generators.kivy_gen import generate_kivy
from app.generators.react_gen import generate_react
from app.models import Component

Generator = Callable[[list[Component]], dict[str, str]]

GENERATORS: dict[str, Generator] = {
    "kivy": generate_kivy,
    "react": generate_react,
    "flutter": generate_flutter,
    "flet": generate_flet,
}
