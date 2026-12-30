package de.lorenz.ernaehrungstagebuch;

import android.content.ContentResolver;
import android.graphics.Bitmap;
import android.graphics.ImageDecoder;
import android.net.Uri;
import com.google.android.gms.tasks.Tasks;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;
import org.json.JSONObject;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;

final class Scan {
    static JSONObject process(ContentResolver resolver, Uri source, DiaryStore store) throws Exception {
        // ImageDecoder applies EXIF rotation. Re-encoding discards location and camera metadata.
        Bitmap image = ImageDecoder.decodeBitmap(ImageDecoder.createSource(resolver, source),
            (decoder, info, input) -> {
                int w = info.getSize().getWidth();
                int h = info.getSize().getHeight();
                double scale = Math.min(1.0, 2560.0 / Math.max(w, h));
                decoder.setTargetSize(Math.max(1, (int) (w*scale)), Math.max(1, (int) (h*scale)));
                decoder.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);
            });
        try {
            File photo = store.newPhoto();
            try (FileOutputStream stream = new FileOutputStream(photo)) {
                if (!image.compress(Bitmap.CompressFormat.JPEG, 90, stream)) throw new IOException();
            }
            String text = "";
            try (TextRecognizer reader = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)) {
                text = Tasks.await(reader.process(InputImage.fromBitmap(image, 0))).getText();
            } catch (Exception ignored) {
                // A failed scan must not prevent manual entry or destroy the photo.
            }
            return new JSONObject().put("file", photo.getName()).put("text", text);
        } finally {
            image.recycle();
        }
    }
}
