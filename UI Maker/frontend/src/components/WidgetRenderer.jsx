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
};

export function WidgetRenderer({ type, props }) {
  const Widget = WIDGETS[type];
  if (!Widget) return null;
  return <Widget {...props} />;
}
