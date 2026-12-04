using System.Drawing;
using System.Windows.Forms;

namespace QuadClicker.Core;

/// <summary>Manages the system tray NotifyIcon lifecycle.</summary>
internal sealed class TrayManager : IDisposable
{
    private readonly NotifyIcon _icon;
    private bool _disposed;

    internal event Action? ShowWindowRequested;
    internal event Action? ToggleClickingRequested;
    internal event Action? QuitRequested;

    internal TrayManager()
    {
        _icon = new NotifyIcon
        {
            Text    = "QuadClicker - now with 4x the clicks",
            Visible = false,
            Icon    = LoadIcon()
        };

        var menu = new ContextMenuStrip();
        menu.Items.Add("Show Window",   null, (_, _) => ShowWindowRequested?.Invoke());
        menu.Items.Add("Start / Stop",  null, (_, _) => ToggleClickingRequested?.Invoke());
        menu.Items.Add(new ToolStripSeparator());
        menu.Items.Add("Quit",          null, (_, _) => QuitRequested?.Invoke());

        _icon.ContextMenuStrip = menu;
        _icon.DoubleClick     += (_, _) => ShowWindowRequested?.Invoke();
    }

    /// <summary>Loads the app icon from the assembly resources; falls back to the stock icon.</summary>
    private static Icon LoadIcon()
    {
        try
        {
            var info = System.Windows.Application.GetResourceStream(
                new Uri("pack://application:,,,/Assets/quadclicker.ico"));
            if (info is not null)
            {
                using var stream = info.Stream;
                // Take the frame drawn for the tray's size (16 px at 100 % scaling, 24 at 150 %).
                // new Icon(stream) would take the 32 px frame, which the shell then shrinks.
                return new Icon(stream, SystemInformation.SmallIconSize);
            }
        }
        catch (Exception)
        {
            // No WPF application or resource available (e.g. unit tests): use the fallback.
        }
        return SystemIcons.Application;
    }

    internal void Show()
    {
        ObjectDisposedException.ThrowIf(_disposed, this);
        _icon.Visible = true;
    }

    internal void Hide()
    {
        ObjectDisposedException.ThrowIf(_disposed, this);
        _icon.Visible = false;
    }

    internal void SetActiveState(bool isClicking)
    {
        ObjectDisposedException.ThrowIf(_disposed, this);
        _icon.Text = isClicking ? "QuadClicker — Clicking" : "QuadClicker - now with 4x the clicks";
        // TODO: swap to animated icon when assets are available
    }

    public void Dispose()
    {
        if (!_disposed)
        {
            _icon.Visible = false;
            _icon.Dispose();
            _disposed = true;
        }
    }
}
