Pod::Spec.new do |s|
  s.name = 'NameCheck'
  s.version = '1.0.0'
  s.summary = 'Private name screening'
  s.author = 'Rachit Gupta'
  s.homepage = 'https://github.com/rchtgpt/rename-contacts-ios'
  s.license = 'Proprietary'
  s.source = { :git => 'https://github.com/rchtgpt/rename-contacts-ios.git' }
  s.platform = :ios, '16.4'
  s.source_files = '*.swift'
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
end
