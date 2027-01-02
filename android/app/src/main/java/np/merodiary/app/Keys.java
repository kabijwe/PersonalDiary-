package np.merodiary.app;

import android.content.Context;
import android.media.AudioAttributes;
import android.media.MediaMetadata;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.Handler;

/** Tells the phone that something of ours is sounding, and on which volume. Without it the volume buttons of a closed or locked phone change the ringer and not a radio that came on as an alarm. */
final class Keys {
    interface Hands { void flip(); void turn(int d); void stop(); }
    private MediaSession s;
    Keys(Context c, Handler on, Hands h) {
        try {
            s = new MediaSession(c, "mero"); s.setCallback(new MediaSession.Callback() {
                @Override public void onPlay() { h.flip(); }
                @Override public void onPause() { h.flip(); }
                @Override public void onSkipToNext() { h.turn(1); }
                @Override public void onSkipToPrevious() { h.turn(-1); }
                @Override public void onStop() { h.stop(); }
            }, on);
        } catch (RuntimeException e) { s = null; }
    }
    void say(AudioAttributes how, String name, boolean sounding) {
        if (s == null) return; try {
            s.setPlaybackToLocal(how); s.setMetadata(new MediaMetadata.Builder().putString(MediaMetadata.METADATA_KEY_TITLE, name).build());
            s.setPlaybackState(new PlaybackState.Builder().setActions(PlaybackState.ACTION_PLAY | PlaybackState.ACTION_PAUSE | PlaybackState.ACTION_PLAY_PAUSE | PlaybackState.ACTION_STOP | PlaybackState.ACTION_SKIP_TO_NEXT | PlaybackState.ACTION_SKIP_TO_PREVIOUS).setState(sounding ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED, PlaybackState.PLAYBACK_POSITION_UNKNOWN, sounding ? 1 : 0).build()); s.setActive(true);
        } catch (RuntimeException ignored) { }
    }
    void end() { MediaSession x = s; s = null; if (x != null) try { x.setActive(false); x.release(); } catch (RuntimeException ignored) { } }
}
