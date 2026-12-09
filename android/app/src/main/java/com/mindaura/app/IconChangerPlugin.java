package com.mindaura.app;

import android.content.ComponentName;
import android.content.pm.PackageManager;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "IconChanger")
public class IconChangerPlugin extends Plugin {
    private static final String[] ALIASES = {
        ".MainActivity", ".MainActivityPearl", ".MainActivityClear",
        ".MainActivityDark", ".MainActivityNeon"
    };

    @PluginMethod
    public void setIcon(PluginCall call) {
        String icon = call.getString("icon", "navy");
        String target;
        switch (icon) {
            case "pearl": target = ".MainActivityPearl"; break;
            case "clear": target = ".MainActivityClear"; break;
            case "dark": target = ".MainActivityDark"; break;
            case "neon": target = ".MainActivityNeon"; break;
            default: target = ".MainActivity"; break;
        }
        PackageManager pm = getContext().getPackageManager();
        String pkg = getContext().getPackageName();
        for (String alias : ALIASES) {
            int state = alias.equals(target)
                ? PackageManager.COMPONENT_ENABLED_STATE_ENABLED
                : PackageManager.COMPONENT_ENABLED_STATE_DISABLED;
            pm.setComponentEnabledSetting(new ComponentName(pkg, pkg + alias), state,
                PackageManager.DONT_KILL_APP);
        }
        call.resolve();
    }
}
