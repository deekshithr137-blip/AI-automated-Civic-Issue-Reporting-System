Add correctly labelled PNG, JPG, JPEG, or WEBP photos in these folders (case-insensitive matching is supported by train.py, though exact capitalization is recommended for cross-platform consistency):

Pothole/
Garbage/
Water Leakage/
Drainage Problem/
Streetlight Problem/

Current dataset status
======================

Active folders used by train.py:
- Drainage problem/     : 50 images
- Garbage/              : 50 images
- pothole/              : 50 images
- Streetlight problem/  : 50 images
- Water leakage/        : 10 images  (severely underrepresented — add more varied photos!)

Additional folders currently present but NOT used by train.py or the web app:
- illegal_dumping/        : 50 images
- public_property_damage/ : 50 images

Current saved model evaluation (see deep_learning/saved_model/evaluation.json):
- Deterministic 70/20/10 split per class (seed 42)
- Held-out test accuracy: 52.38% (loss: 1.4756) across 21 test images (only 1 Water Leakage test image)
- Note: The earlier double-normalization bug in backend/ai_service.py and deep_learning/predict.py has been fixed.

Ten images per class is only the minimum required to run train.py, not enough to claim reliable predictions. Add substantially more varied, properly licensed images (especially for Water Leakage), inspect splits for near-duplicates, and retrain before relying on automated predictions.

Never put API tokens or Kaggle credentials in this repository. Preserve the source, license, attribution, and version alongside each imported dataset.
