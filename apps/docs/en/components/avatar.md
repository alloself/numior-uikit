# Avatar

A person's photo, initials or icon.

<Example name="avatar/Basic" />

Pass the photo in `src` and the name in `name`: without a photo the avatar shows the initials.

## Installation

```ts
import { NuiAvatar, NuiAvatarGroup } from '@numior/kit';
```

## Usage

Change the size, the shape and the status.

<Configurator name="NuiAvatar" />

## Examples

### Team

Pass the people in `items` and cap how many show with `max`.

<Example name="avatar/Group" />

### Status

Set `status` to tell whether the person is online, offline, busy or away.

<Example name="avatar/Status" />

### Counter in the corner

Pass the number to `badge`.

<Example name="avatar/Badge" />

## Behavior

A photo that fails to load gives way to the initials from the first and last words of `name`.
Without a name, an icon shows.

A gap around the status dot and between the round avatars of a group lets the background through.
Square avatars stand side by side without overlapping.

## Accessibility

A screen reader names the avatar by `alt` or `name` and skips an avatar without either. The
status dot has its own label, such as "Online" or "Busy", and `statusLabel` replaces it. Name a
group with `label`.

## API

<ApiReference :names="['NuiAvatar', 'NuiAvatarGroup']" />
