package io.github.butter3662.photovideo;

import android.os.Bundle;
import android.view.WindowManager;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import androidx.appcompat.app.AlertDialog;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(VideoSaverPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        // 영상 만드는 동안 화면이 꺼지지 않게
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        // 음악이 버튼 한 번에 바로 나오게
        bridge.getWebView().getSettings().setMediaPlaybackRequiresUserGesture(false);
        // 뒤로 가기를 실수로 눌러 작업이 사라지지 않게
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                new AlertDialog.Builder(MainActivity.this)
                    .setMessage("앱을 끌까요?\n넣은 사진과 자막은 사라집니다.")
                    .setPositiveButton("끄기", (d, w) -> finish())
                    .setNegativeButton("계속하기", null)
                    .show();
            }
        });
    }
}
