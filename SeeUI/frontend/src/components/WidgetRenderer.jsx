import { Button } from './widgets/Button';
import { TextField } from './widgets/TextField';
import { Label } from './widgets/Label';
import { Rectangle } from './widgets/Rectangle';
import { Switch } from './widgets/Switch';
import { Checkbox } from './widgets/Checkbox';
import { Slider } from './widgets/Slider';
import { ProgressBar } from './widgets/ProgressBar';
import { Image } from './widgets/Image';
import { Card } from './widgets/Card';
import { FloatingActionButton } from './widgets/FloatingActionButton';
import { Avatar } from './widgets/Avatar';
import { Divider } from './widgets/Divider';
import { Icon } from './widgets/Icon';
import { Dropdown } from './widgets/Dropdown';
import { AppBar } from './widgets/AppBar';
import { TextArea } from './widgets/TextArea';
import { RadioButton } from './widgets/RadioButton';
import { SearchBar } from './widgets/SearchBar';
import { Badge } from './widgets/Badge';
import { Link } from './widgets/Link';
import { Alert } from './widgets/Alert';
import { Circle } from './widgets/Circle';

const WIDGETS = {
  Button,
  TextField,
  Label,
  Rectangle,
  Switch,
  Checkbox,
  Slider,
  ProgressBar,
  Image,
  Card,
  FloatingActionButton,
  Avatar,
  Divider,
  Icon,
  Dropdown,
  AppBar,
  TextArea,
  RadioButton,
  SearchBar,
  Badge,
  Link,
  Alert,
  Circle,
};

export function WidgetRenderer({ type, props }) {
  const Widget = WIDGETS[type];
  if (!Widget) return null;
  return <Widget {...props} />;
}
