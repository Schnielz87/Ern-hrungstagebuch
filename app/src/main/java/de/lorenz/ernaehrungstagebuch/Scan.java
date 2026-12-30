package de.lorenz.ernaehrungstagebuch;

import android.content.ContentResolver;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.ColorMatrix;
import android.graphics.ColorMatrixColorFilter;
import android.graphics.ImageDecoder;
import android.graphics.Paint;
import android.graphics.Rect;
import android.net.Uri;
import com.google.android.gms.tasks.Tasks;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.Text;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Locale;
import java.util.concurrent.TimeUnit;

final class Scan {
    static JSONObject process(ContentResolver resolver, Uri source, DiaryStore store) throws Exception {
        // ImageDecoder applies EXIF rotation. Re-encoding removes EXIF and location data.
        Bitmap image = ImageDecoder.decodeBitmap(ImageDecoder.createSource(resolver, source),
            (decoder, info, input) -> {
                int w = info.getSize().getWidth();
                int h = info.getSize().getHeight();
                double scale = Math.min(1.0, 3072.0 / Math.max(w, h));
                decoder.setTargetSize(Math.max(1, (int) (w*scale)), Math.max(1, (int) (h*scale)));
                decoder.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);
            });
        try {
            File photo = store.newPhoto();
            try (FileOutputStream stream = new FileOutputStream(photo)) {
                if (!image.compress(Bitmap.CompressFormat.JPEG, 94, stream)) throw new IOException();
            }
            return recognize(image, photo.getName(), false);
        } finally {
            image.recycle();
        }
    }

    /** Coordinates are fractions of the upright copy, never screen pixels. */
    static JSONObject crop(DiaryStore store, String name, double x1, double y1, double x2, double y2)
            throws Exception {
        if (!(x1 >= 0 && y1 >= 0 && x2 <= 1 && y2 <= 1 && x2>x1 && y2>y1))
            throw new IOException();
        Bitmap original = BitmapFactory.decodeFile(store.photo(name).getAbsolutePath());
        if (original == null) throw new IOException();
        Bitmap section = null;
        try {
            int w = original.getWidth(), h = original.getHeight();
            int left = (int)(x1*w), top = (int)(y1*h);
            int width = (int)Math.ceil(x2*w)-left, height = (int)Math.ceil(y2*h)-top;
            if (width < 24 || height < 12) throw new IOException();
            section = Bitmap.createBitmap(original, left, top, width, height);
            if (section != original) original.recycle();
            return recognize(section, name, true);
        } finally {
            if (section != null && section != original) section.recycle();
            if (!original.isRecycled()) original.recycle();
        }
    }

    private static Bitmap enhance(Bitmap image) {
        int w = image.getWidth(), h = image.getHeight();
        double scale = Math.min(3.0, 2400.0/Math.max(w,h));
        Bitmap output = Bitmap.createBitmap(Math.max(1,(int)(w*scale)), Math.max(1,(int)(h*scale)),
            Bitmap.Config.ARGB_8888);
        // Dark packaging with white letters often reads better with the polarity reversed.
        long sum = 0;
        for (int i=0; i<16; i++) for (int j=0; j<16; j++) {
            int rgb=image.getPixel((w-1)*i/15,(h-1)*j/15);
            sum += (77*((rgb>>16)&255)+150*((rgb>>8)&255)+29*(rgb&255))>>8;
        }
        float gain = (sum/256 < 115) ? -1.45f : 1.45f;
        float bias = 128f*(1f-gain);
        ColorMatrix color = new ColorMatrix();
        color.setSaturation(0);
        color.postConcat(new ColorMatrix(new float[]{
            gain,0,0,0,bias, 0,gain,0,0,bias, 0,0,gain,0,bias, 0,0,0,1,0
        }));
        Paint paint = new Paint(Paint.FILTER_BITMAP_FLAG);
        paint.setColorFilter(new ColorMatrixColorFilter(color));
        new Canvas(output).drawBitmap(image,null,new Rect(0,0,output.getWidth(),output.getHeight()),paint);
        return output;
    }

    private static JSONObject read(TextRecognizer reader, Bitmap image) throws Exception {
        Text text = Tasks.await(reader.process(InputImage.fromBitmap(image, 0)), 30, TimeUnit.SECONDS);
        JSONArray uncertain = new JSONArray();
        ArrayList<Integer> heights = new ArrayList<>();
        for (Text.TextBlock block : text.getTextBlocks()) {
            for (Text.Line line : block.getLines()) {
                if (line.getBoundingBox()!=null) heights.add(line.getBoundingBox().height());
                for (Text.Element word : line.getElements()) {
                    float confidence=word.getConfidence();
                    if (confidence>0 && confidence<0.76f && uncertain.length()<50)
                        uncertain.put(word.getText());
                }
            }
        }
        Collections.sort(heights);
        String raw=text.getText();
        boolean small=heights.isEmpty() || heights.get(heights.size()/2)<23;
        return new JSONObject().put("text", raw.substring(0,Math.min(32000,raw.length())))
            .put("low",uncertain).put("small",small);
    }

    private static JSONObject recognize(Bitmap image, String file, boolean cropped) throws Exception {
        JSONObject result = new JSONObject().put("text","").put("file",file).put("cropped",cropped);
        try (TextRecognizer reader = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)) {
            JSONObject first=read(reader, image);
            result.put("text",first.getString("text")).put("low",first.getJSONArray("low"));
            if (cropped || first.getBoolean("small") || first.getJSONArray("low").length()>0 ||
                    !first.getString("text").toLowerCase(Locale.ROOT).contains("zutaten")) {
                Bitmap enhanced=enhance(image);
                try { result.put("alternate",read(reader,enhanced)); }
                finally { enhanced.recycle(); }
            }
        } catch (Exception | OutOfMemoryError ignored) {
            // Keep the photo and any successful first pass for manual review.
        }
        return result;
    }
}
