from app.generators.flet_gen import generate_flet
from app.generators.flutter_gen import generate_flutter
from app.generators.kivy_gen import generate_kivy
from app.generators.react_gen import generate_react
from app.generators.utils import (
    dart_string,
    flet_icon_name,
    flutter_color,
    flutter_icon_name,
    kivy_icon_name,
    normalize_hex,
    normalize_options,
    range_props,
    svg_icon_path,
)
from app.models import Component

COMPONENTS = [
    Component(
        id="c1",
        type="Button",
        x=24,
        y=32,
        width=140,
        height=48,
        props={
            "label": "Click me",
            "background": "#8a2be2",
            "color": "#ffffff",
            "fontSize": 16,
            "borderRadius": 8,
        },
    ),
    Component(
        id="c2",
        type="TextField",
        x=24,
        y=100,
        width=220,
        height=48,
        props={"placeholder": "Email", "borderColor": "#6a0dad"},
    ),
    Component(
        id="c3",
        type="Label",
        x=24,
        y=170,
        width=160,
        height=32,
        props={"text": "Hello", "color": "#e0e0e0"},
    ),
    Component(
        id="c4",
        type="Rectangle",
        x=24,
        y=220,
        width=120,
        height=120,
        props={"background": "#00ff00", "borderRadius": 12},
    ),
]

ALL_WIDGETS = [
    ("Button", {"label": "Save", "background": "#8a2be2", "color": "#ffffff"}),
    ("TextField", {"placeholder": "Email", "borderColor": "#6a0dad"}),
    ("Label", {"text": "Hello", "color": "#e0e0e0"}),
    ("Rectangle", {"background": "#00ff00", "borderRadius": 12}),
    (
        "Switch",
        {
            "value": True,
            "activeColor": "#8a2be2",
            "inactiveColor": "#3a3a5c",
            "thumbColor": "#ffffff",
        },
    ),
    (
        "Checkbox",
        {
            "label": "Remember me",
            "checked": True,
            "activeColor": "#8a2be2",
            "color": "#e0e0e0",
            "fontSize": 15,
        },
    ),
    (
        "Slider",
        {
            "value": 35,
            "min": 0,
            "max": 100,
            "activeColor": "#8a2be2",
            "inactiveColor": "#3a3a5c",
        },
    ),
    (
        "ProgressBar",
        {
            "value": 60,
            "color": "#8a2be2",
            "trackColor": "#2a2a4a",
            "borderRadius": 6,
        },
    ),
    (
        "Image",
        {
            "src": "https://picsum.photos/seed/seeui/400/300",
            "fit": "cover",
            "borderRadius": 12,
        },
    ),
    (
        "Card",
        {
            "title": "Card title",
            "subtitle": "Supporting text goes here",
            "background": "#1e1e3a",
            "color": "#e0e0e0",
            "subtitleColor": "#9a9ab5",
            "fontSize": 16,
            "borderRadius": 16,
            "elevation": 4,
        },
    ),
    (
        "FloatingActionButton",
        {
            "icon": "add",
            "background": "#8a2be2",
            "color": "#ffffff",
            "borderRadius": 16,
        },
    ),
    (
        "Avatar",
        {
            "initials": "AB",
            "background": "#8a2be2",
            "color": "#ffffff",
            "fontSize": 22,
        },
    ),
    ("Divider", {"color": "#3a3a5c", "thickness": 2}),
    ("Icon", {"icon": "star", "color": "#e0e0e0", "size": 36}),
    (
        "Dropdown",
        {
            "options": ["One", "Two", "Three"],
            "value": "Two",
            "background": "#1e1e3a",
            "color": "#e0e0e0",
            "borderColor": "#3a3a5c",
            "borderRadius": 8,
            "fontSize": 14,
        },
    ),
    (
        "AppBar",
        {
            "title": "Dashboard",
            "background": "#1e1e3a",
            "color": "#ffffff",
            "fontSize": 20,
            "borderRadius": 12,
        },
    ),
    (
        "TextArea",
        {
            "placeholder": "Message",
            "background": "#2a003a",
            "color": "#e0e0e0",
            "borderColor": "#6a0dad",
            "fontSize": 15,
            "borderRadius": 8,
        },
    ),
    (
        "RadioButton",
        {
            "label": "Remember",
            "checked": True,
            "activeColor": "#8a2be2",
            "color": "#e0e0e0",
            "fontSize": 15,
        },
    ),
    (
        "SearchBar",
        {
            "placeholder": "Search docs",
            "background": "#1e1e3a",
            "color": "#e0e0e0",
            "borderColor": "#3a3a5c",
            "fontSize": 14,
            "borderRadius": 999,
        },
    ),
    (
        "Badge",
        {
            "label": "New",
            "background": "#8a2be2",
            "color": "#ffffff",
            "fontSize": 12,
            "borderRadius": 999,
        },
    ),
    (
        "Link",
        {
            "text": "Learn more",
            "color": "#a855f7",
            "fontSize": 15,
            "underline": True,
        },
    ),
    (
        "Alert",
        {
            "message": "Heads up",
            "background": "#2a1f4a",
            "color": "#e0e0e0",
            "accentColor": "#fbbf24",
            "fontSize": 14,
            "borderRadius": 12,
        },
    ),
    (
        "Circle",
        {
            "background": "#00ff00",
            "borderColor": "#ffffff",
            "borderWidth": 2,
        },
    ),
]

ALL_COMPONENTS = [
    Component(
        id=f"w{index}",
        type=widget_type,
        x=12 + (index % 2) * 30,
        y=16 + index * 48,
        width=200,
        height=48,
        props=props,
    )
    for index, (widget_type, props) in enumerate(ALL_WIDGETS)
]


def test_normalize_hex():
    assert normalize_hex("#ABCDEF") == "#abcdef"
    assert normalize_hex("abc") == "#aabbcc"
    assert normalize_hex("not-a-color", "#123456") == "#123456"


def test_flutter_color():
    assert flutter_color("#00ff00") == "Color(0xFF00FF00)"


def test_dart_string_escapes_interpolation():
    assert dart_string("$money") == "'\\$money'"


def test_normalize_options():
    assert normalize_options("One, Two, One, , Three") == ["One", "Two", "Three"]
    assert normalize_options([]) == ["Option 1", "Option 2", "Option 3"]
    assert normalize_options(["A", "B", "A"]) == ["A", "B"]


def test_range_props_guards_invalid_ranges():
    low, high, value = range_props({"min": 80, "max": 20, "value": 999})
    assert low == 80
    assert high == 81
    assert value == 81


def test_icon_mappings():
    for name in (
        "add",
        "home",
        "settings",
        "favorite",
        "star",
        "check",
        "close",
        "edit",
        "delete",
        "search",
        "menu",
        "notifications",
        "arrow_forward",
        "person",
    ):
        assert kivy_icon_name(name)
        assert flutter_icon_name(name).startswith("Icons.")
        assert flet_icon_name(name).startswith("ft.Icons.")
        assert svg_icon_path(name).startswith("M")

    assert kivy_icon_name("settings") == "cog"
    assert flutter_icon_name("arrow_forward") == "Icons.arrow_forward"
    assert flet_icon_name("person") == "ft.Icons.PERSON"
    assert kivy_icon_name("not-real") == "star"


def test_kivy_generator_produces_valid_python():
    files = generate_kivy(COMPONENTS)
    assert set(files) == {"main.py"}
    code = files["main.py"]
    compile(code, "main.py", "exec")
    assert "MDRaisedButton" in code
    assert "MDTextField" in code
    assert "StyledLabel" in code
    assert "Rectangle(" in code
    # Top-left y=32 with height=48 becomes Kivy's bottom-left origin.
    assert "pos=(24, 764)" in code


def test_kivy_generator_supports_all_widgets():
    files = generate_kivy(ALL_COMPONENTS)
    code = files["main.py"]
    compile(code, "main.py", "exec")
    for snippet in (
        "MDSwitch(",
        "MDCheckbox(",
        "MDSlider(",
        "MDProgressBar(",
        "FitImage(",
        "MDCard(",
        "FixedFloatingActionButton(",
        "FixedIcon(",
        "Spinner(",
        "show_off=False",
        "multiline=True",
        "# AppBar",
        "# RadioButton",
        "# SearchBar",
        "# Badge",
        "# Link",
        "# Alert",
        "# Circle",
    ):
        assert snippet in code
    assert code.count("# FloatingActionButton") == 1


def test_kivy_generator_escapes_text():
    files = generate_kivy(
        [
            Component(
                id="c1",
                type="Label",
                props={"text": 'He said "hi"\nnext line'},
            )
        ]
    )
    compile(files["main.py"], "main.py", "exec")


def test_react_generator():
    files = generate_react(COMPONENTS)
    assert set(files) == {"App.jsx"}
    code = files["App.jsx"]
    assert "export default App;" in code
    assert "<button" in code
    assert "<input" in code
    assert '{"Click me"}' in code
    assert "borderRadius: 12" in code
    assert "left: 24" in code


def test_react_generator_emits_accessible_semantics():
    files = generate_react(ALL_COMPONENTS)
    code = files["App.jsx"]
    for snippet in (
        "<main",
        'type="button"',
        'role="switch"',
        'role="checkbox"',
        'role="slider"',
        'role="progressbar"',
        'role="radio"',
        'role="search"',
        'role="separator"',
        'role="alert"',
        "<header",
        "<a",
        'aria-label={"Email"}',
        'aria-label={"Search docs"}',
        'aria-label={"Remember me"}',
        'aria-label={"Remember"}',
        'alt={"Image"}',
        'loading="lazy"',
        'aria-valuenow={60}',
        'aria-valuemin={0}',
        'aria-valuemax={100}',
    ):
        assert snippet in code
    assert "/* Label */}\n      <p" in code
    forbidden_whitespace = [line for line in code.splitlines() if line != line.rstrip()]
    assert forbidden_whitespace == []
    assert code.endswith("\n")


def test_react_generator_supports_all_widgets():
    code = generate_react(ALL_COMPONENTS)["App.jsx"]
    for widget_type in (name for name, _ in ALL_WIDGETS):
        assert f"/* {widget_type} */" in code
    for snippet in (
        "<select",
        "<img",
        "<svg",
        "objectFit",
        "WebkitLineClamp",
        "onError",
        "<textarea",
        "textDecoration",
        "/* AppBar */",
        "/* RadioButton */",
        "/* SearchBar */",
        "/* Badge */",
        "/* Link */",
        "/* Alert */",
        "/* Circle */",
    ):
        assert snippet in code


def test_flutter_generator():
    files = generate_flutter(COMPONENTS)
    assert set(files) == {"main.dart"}
    code = files["main.dart"]
    assert "class GeneratedApp extends StatelessWidget" in code
    assert "Stack(" in code
    assert "ElevatedButton(" in code
    assert "TextField(" in code
    assert "Color(0xFF00FF00)" in code
    assert "'Hello'" in code


def test_flutter_generator_supports_all_widgets():
    code = generate_flutter(ALL_COMPONENTS)["main.dart"]
    for widget_type in (name for name, _ in ALL_WIDGETS):
        assert f"// {widget_type}" in code
    for snippet in (
        "Switch(",
        "Checkbox(",
        "Slider(",
        "LinearProgressIndicator(",
        "Image.network(",
        "Card(",
        "FloatingActionButton(",
        "BoxShape.circle",
        "Divider(",
        "DropdownButton<String>(",
        "Radio<bool>(",
        "Icons.search",
        "TextDecoration.underline",
        "TextArea",
        "AppBar",
        "Badge",
        "Link",
        "Alert",
    ):
        assert snippet in code


def test_flet_generator_supports_all_widgets():
    files = generate_flet(ALL_COMPONENTS)
    assert set(files) == {"main.py"}
    code = files["main.py"]
    compile(code, "main.py", "exec")
    assert "import flet as ft" in code
    assert "ft.run(main)" in code
    assert "ft.Stack(" in code
    for widget_type in (name for name, _ in ALL_WIDGETS):
        assert f"# {widget_type}" in code
    for snippet in (
        "ft.Switch(",
        "ft.Checkbox(",
        "ft.Slider(",
        "ft.ProgressBar(",
        "ft.Image(",
        "ft.Card(",
        "ft.FloatingActionButton(",
        "ft.CircleAvatar(",
        "ft.Divider(",
        "ft.Icon(",
        "ft.Dropdown(",
        "ft.OutlineInputBorder(",
        "ft.RadioGroup(",
        "ft.Icons.SEARCH",
        "ft.TextDecoration.UNDERLINE",
        "ft.FontWeight.W_600",
    ):
        assert snippet in code


def test_dropdown_normalizes_options_and_selection():
    component = Component(
        id="dropdown",
        type="Dropdown",
        props={"options": "One, Two, One, , Three", "value": "Missing"},
    )
    assert "Missing" not in generate_react([component])["App.jsx"]
    assert 'value={"One"}' in generate_react([component])["App.jsx"]
    assert "value: 'One'" in generate_flutter([component])["main.dart"]
    assert 'value="One"' in generate_flet([component])["main.py"]
    assert 'text="One"' in generate_kivy([component])["main.py"]


def test_invalid_props_do_not_break_generators():
    component = Component(
        id="bad",
        type="Card",
        x=-500,
        y=9999,
        width=9999,
        height=9999,
        props={
            "background": "not-a-color",
            "color": 42,
            "fontSize": "huge",
            "borderRadius": -10,
            "elevation": -5,
        },
    )
    for generator, filename in (
        (generate_kivy, "main.py"),
        (generate_react, "App.jsx"),
        (generate_flutter, "main.dart"),
        (generate_flet, "main.py"),
    ):
        files = generator([component])
        assert filename in files
        if filename.endswith(".py"):
            compile(files[filename], filename, "exec")


def test_empty_designs_still_generate_files():
    for generator, filename in (
        (generate_kivy, "main.py"),
        (generate_react, "App.jsx"),
        (generate_flutter, "main.dart"),
        (generate_flet, "main.py"),
    ):
        files = generator([])
        assert filename in files
        assert files[filename].strip()


def test_generators_use_custom_canvas_dimensions():
    component = Component(
        id="edge",
        type="Rectangle",
        x=1300,
        y=800,
        width=200,
        height=150,
        props={"background": "#123456"},
    )
    expectations = {
        "kivy": (
            generate_kivy,
            "main.py",
            ("CANVAS_WIDTH = 1440", "CANVAS_HEIGHT = 900"),
        ),
        "react": (
            generate_react,
            "App.jsx",
            ("const CANVAS_WIDTH = 1440;", "const CANVAS_HEIGHT = 900;"),
        ),
        "flutter": (
            generate_flutter,
            "main.dart",
            ("const double canvasWidth = 1440;", "const double canvasHeight = 900;"),
        ),
        "flet": (
            generate_flet,
            "main.py",
            ("CANVAS_WIDTH = 1440", "CANVAS_HEIGHT = 900"),
        ),
    }
    for name, (generator, filename, header_snippets) in expectations.items():
        code = generator(
            [component], canvas_width=1440, canvas_height=900
        )[filename]
        for snippet in header_snippets:
            assert snippet in code, name
        # Widget is clamped inside the custom canvas (1440 - 200, 900 - 150).
        if filename.endswith(".py"):
            compile(code, filename, "exec")
        if name == "kivy":
            assert "pos=(1240, 0)" in code
        else:
            assert "1240" in code
            assert "750" in code
        # Default generation still uses the 390x844 canvas.
        default_code = generator([component])[filename]
        assert "390" in default_code
        assert "844" in default_code

