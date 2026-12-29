package ir.poolomkoo.alerts;

public class BluTest {
    public static void main(String[] args) {
        String line="بلو\nبرداشت پول\nسارا عزیز، ۱٬۵۰۰٬۰۰۰ریال از حساب شما پرید.\nموجودی: ۷٬۰۰۰٬۰۰۰ ریال\n۰۷:۲۲\n۱۴۰۵.۱۰.۰۷";
        BluAlert alert=BluAlert.parse(line,0);
        assert alert!=null && alert.amount.equals("۱٬۵۰۰٬۰۰۰") && alert.direction.startsWith("از حساب");
        assert alert.time.equals("۰۷:۲۲") && alert.date.equals("۱۴۰۵.۱۰.۰۷");
        assert alert.id.length()==64 && alert.id.equals(BluAlert.parse(line,1200).id);
        assert BluAlert.parse("واریز پول\n1,000 ریال به حساب شما نشست.",0).amount.equals("1,000");
        assert BluAlert.parse(line.replace("برداشت پول", "بررسی درخواست انتقال"),0)==null;
        assert BluAlert.parse(line.replace("سارا", "رمز ورود"),0)==null;
        assert BluAlert.parse(line.replace("پرید", "مسدود شد"),0)==null;
        assert BluAlert.parse("بلو\nکد ورود: 12345",0)==null;
        assert BluAlert.parse("بلو\nموجودی: 123456 ریال",0)==null;
        assert BluAlert.parse("واریز پول\n1,00 ریال به حساب شما نشست.",0)==null;
        System.out.println("Android parser tests passed");
    }
}
